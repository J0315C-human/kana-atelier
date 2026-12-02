import type {MistakeAnalysis} from './mistake-analysis.js';
import {byId as $, findElement} from './dom.js';
import {kanaCatalog} from './kana.js';
import type {FontPerformance, FontStatsView} from './progress.js';
import type {Mistake, PracticeSummary, SpeedSummary, Summary} from './progress-data.js';
import {fontFamily} from './quiz-fonts.js';
import type {ScriptChoice} from './quiz-types.js';
import {settings} from './settings.js';
import type {Metric} from './settings.js';
import {wordQuiz} from './words.js';

export const statsView = (() => {
  const speedScore = (milliseconds: number) => 100 / (1 + (milliseconds / 4000) ** 2);
  const formatTime = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}s`;

  let mistakesView: 'history' | 'common' = 'history';

  function label(className: string, text: string) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
  }

  function symbol(kana: string, reading?: string) {
    const item = document.createElement('span');
    item.className = 'analysis-symbol';
    item.append(label('analysis-kana', kana));
    if (reading) item.append(label('analysis-romaji', reading));
    return item;
  }

  function renderList(id: string, rows: HTMLLIElement[]) {
    const list = $(id);
    list.hidden = rows.length === 0;
    $(`${id}-empty`).hidden = rows.length > 0;
    list.replaceChildren(...rows);
  }

  function renderMistakes(history: readonly Mistake[], common: MistakeAnalysis['commonMistakes']) {
    const showHistory = mistakesView === 'history';
    const entries = showHistory ? history.slice(0, 10).map(({script, kana, answer, expected}) => ({
      prompt: script === 'katakana' ? kanaCatalog.toKatakana(kana) : kana,
      answer,
      expected
    })) : common;
    const current = showHistory ? 'History' : 'Common';
    const next = showHistory ? 'Common' : 'History';
    $('mistakesView').textContent = `${current} ↔`;
    $('mistakesView').setAttribute('aria-label', `Mistakes: ${current}. Switch to ${next}.`);
    const description = showHistory ? 'Your recent character and word mistakes' : 'Your most frequent character mistakes';
    const descriptionElement = $('mistakes-description');
    if (descriptionElement.textContent !== description) descriptionElement.textContent = description;
    $('mistakes-empty').textContent = showHistory ? 'Your mistakes will appear here.' : 'No repeated mistakes yet.';
    $('mistakes-headings').hidden = entries.length === 0;
    renderList('mistakes', entries.map(({prompt, answer, expected}) => {
      const row = document.createElement('li');
      row.className = 'mistake-row';
      row.append(symbol(prompt, expected), label('mistake-answer', `“${answer}”`));
      return row;
    }));
  }

  function toggleMistakes(history: readonly Mistake[], common: MistakeAnalysis['commonMistakes']) {
    mistakesView = mistakesView === 'history' ? 'common' : 'history';
    renderMistakes(history, common);
    $('mistakes').scrollTop = 0;
  }

  function renderAnalysis(history: readonly Mistake[], analysis: MistakeAnalysis) {
    renderMistakes(history, analysis.commonMistakes);

    renderList('mix-ups', analysis.mixUps.map(({first, second, firstReading, secondReading, script}) => {
      const displayKana = script === 'katakana' ? kanaCatalog.toKatakana : (kana: string) => kana;
      const item = document.createElement('li');
      const row = document.createElement('div');
      row.className = 'analysis-row';
      row.append(
        symbol(displayKana(first), firstReading),
        label('analysis-arrow', ' ↔ '),
        symbol(displayKana(second), secondReading)
      );
      item.append(row);
      return item;
    }));
  }

  function renderFontStats(fonts: readonly FontPerformance[], view: FontStatsView) {
    const showWeak = view === 'weak';
    const current = showWeak ? 'Worst' : 'Best';
    const next = showWeak ? 'Best' : 'Worst';
    const toggle = $('fontStatsView');
    toggle.textContent = `${current} ↔`;
    toggle.setAttribute('aria-label', `Font Stats: ${current}. Switch to ${next}.`);
    const description = showWeak ? 'Fonts that trip you up the most' : "Fonts that you're the strongest with";
    const descriptionElement = $('font-stats-description');
    if (descriptionElement.textContent !== description) descriptionElement.textContent = description;
    $('font-stats-empty').textContent = showWeak ? 'No fonts with misses and at least three answers yet.' : 'No fonts with at least three answers yet.';
    renderList('font-stats', fonts.map(({font, attempts, mistakes}) => {
      const item = document.createElement('li');
      const preview = label('analysis-kana', 'だいじょうぶです');
      preview.lang = 'ja';
      preview.style.fontFamily = fontFamily(font);
      const count = showWeak ? mistakes : attempts - mistakes;
      const rate = Math.round(100 * count / attempts);
      const outcome = showWeak ? 'missed' : 'correct';
      const info = document.createElement('div');
      const result = label('font-stat-rate', `${rate}% ${outcome}`);
      result.classList.toggle('is-weak', showWeak);
      info.append(label('font-stat-name', font), result);
      item.append(info, preview);
      return item;
    }));
  }

  function renderSymbols(stats: Summary['stats'], speed: SpeedSummary, script: ScriptChoice, metric: Metric) {
    const counts = {strong: 0, learning: 0, 'needs-work': 0, new: 0};
    const practicedExtras = wordQuiz.extraSymbols.filter(symbol => stats[symbol.kana]);
    const symbols = [...kanaCatalog.items, ...practicedExtras].map((item, index) => {
      const result = stats[item.kana] || {correct: 0, total: 0};
      const timing = speed.symbols[item.kana];
      const averageMs = timing && timing.count ? timing.totalMs / timing.count : null;
      const value = metric === 'speed'
        ? (averageMs === null ? null : speedScore(averageMs))
        : (result.total ? Math.round(result.correct / result.total * 100) : null);
      const level = value === null ? 'new' : value >= 90 ? 'strong' : value >= 50 ? 'learning' : 'needs-work';
      counts[level]++;
      const hasMisses = metric === 'speed' && result.total > result.correct;
      return {item, index, value, averageMs, level, hasMisses};
    });

    symbols.sort((a, b) => {
      if (a.value === null) {
        if (b.value !== null) return 1;
        if (a.hasMisses !== b.hasMisses) return a.hasMisses ? -1 : 1;
        return a.index - b.index;
      }
      if (b.value === null) return -1;
      const difference = settings.sortOrder === 'best' ? b.value - a.value : a.value - b.value;
      return difference || a.index - b.index;
    });

    $('symbolStats').innerHTML = symbols.map(({item, value, averageMs, level, hasMisses}) => {
      const kana = script === 'katakana' ? kanaCatalog.toKatakana(item.kana) : item.kana;
      const emptyLabel = hasMisses ? 'no correct answers' : 'no data';
      const bar = value === null
        ? `<span class="symbol-bar new">${emptyLabel}</span>`
        : `<span class="symbol-bar ${level}"><i style="width:${value.toFixed(1)}%"></i></span>`;
      const display = metric === 'speed'
        ? (averageMs === null ? '' : formatTime(averageMs))
        : (value === null ? '' : `${value}%`);
      return `<div class="symbol-row"><span class="symbol-kana">${kana}</span>` +
        `<span class="symbol-romaji">${item.romaji}</span>` +
        bar +
        `<span class="symbol-pct">${display}</span></div>`;
    }).join('');

    const breakdown = $('symbolBreakdown');
    Object.entries(counts).forEach(([level, count]) => {
      const segment = findElement(`.${level}`, breakdown);
      segment.hidden = count === 0;
      segment.style.flexGrow = String(count);
    });

    $('strongCount').textContent = String(counts.strong);
    $('learningCount').textContent = String(counts.learning);
    $('needsWorkCount').textContent = String(counts['needs-work']);
    $('newCount').textContent = String(counts.new);
    const labels = metric === 'speed'
      ? {strong: 'Fast', learning: 'Steady', 'needs-work': 'Slow', new: 'No speed data'}
      : {strong: 'Strong recall', learning: 'Still learning', 'needs-work': 'Needs work', new: 'New'};
    $('strongLabel').textContent = labels.strong;
    $('learningLabel').textContent = labels.learning;
    $('needsWorkLabel').textContent = labels['needs-work'];
    $('newLabel').textContent = labels.new;
    breakdown.setAttribute(
      'aria-label',
      `Symbol breakdown: ${counts.strong} ${labels.strong.toLowerCase()}, ${counts.learning} ${labels.learning.toLowerCase()}, ${counts['needs-work']} ${labels['needs-work'].toLowerCase()}, ${counts.new} ${labels.new.toLowerCase()}`
    );
  }

  function updateSortControl(metric: Metric) {
    const current = metric === 'speed'
      ? (settings.sortOrder === 'best' ? 'Fastest first' : 'Slowest first')
      : (settings.sortOrder === 'best' ? 'Best first' : 'Worst first');
    const next = metric === 'speed'
      ? (settings.sortOrder === 'best' ? 'Slowest first' : 'Fastest first')
      : (settings.sortOrder === 'best' ? 'Worst first' : 'Best first');
    $('statsSort').textContent = `${current} ↕`;
    $('statsSort').setAttribute('aria-label', `Sort stats by symbol: ${current}; click to show ${next}`);
  }

  function render(state: PracticeSummary, script: ScriptChoice) {
    const {attempts, correct, streak, best, stats, speed} = state;
    const metric = settings.metric;
    const accuracy = attempts ? Math.round(correct / attempts * 100) : 0;
    $('accuracy').textContent = metric === 'speed'
      ? (speed.units ? formatTime(speed.totalMs / speed.units) : '—')
      : (attempts ? `${accuracy}%` : '—');
    $('metricToggle').textContent = metric === 'speed' ? 'Speed' : 'Accuracy';
    $('metricToggle').setAttribute('aria-label', metric === 'speed'
      ? 'Show accuracy; currently showing speed' : 'Show speed; currently showing accuracy');
    $('summaryMetricLabel').textContent = metric === 'speed' ? 'Average time per symbol' : 'Overall accuracy';
    $('symbolMetricLabel').textContent = metric.toUpperCase();
    $('streak').textContent = String(streak);
    $('best').textContent = String(best);
    $('attemptsCount').textContent = String(attempts);
    renderSymbols(stats, speed, script, metric);
    updateSortControl(metric);
  }

  function toggleSort(state: PracticeSummary, script: ScriptChoice) {
    settings.setSortOrder(settings.sortOrder === 'best' ? 'worst' : 'best');
    render(state, script);
  }

  function toggleMetric(state: PracticeSummary, script: ScriptChoice) {
    settings.setMetric(settings.metric === 'accuracy' ? 'speed' : 'accuracy');
    render(state, script);
  }

  return {render, renderAnalysis, renderFontStats, toggleMistakes, toggleSort, toggleMetric};
})();
