import type {MistakeAnalysis} from './mistake-analysis.js';
import {byId as $, findElement} from './dom.js';
import {kanaCatalog} from './kana.js';
import type {Mistake, PracticeSummary, SpeedSummary, Summary} from './progress-data.js';
import type {ScriptChoice} from './quiz-types.js';
import {settings} from './settings.js';
import type {Metric} from './settings.js';
import {wordQuiz} from './words.js';

export const statsView = (() => {
  const speedScore = (milliseconds: number) => 100 / (1 + (milliseconds / 4000) ** 2);
  const formatTime = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}s`;

  function renderHistory(history: readonly Mistake[]) {
    const list = $('history');
    list.replaceChildren();
    if (!history.length) {
      list.innerHTML = '<p class="empty-state">Your mistakes will appear here.</p>';
      return;
    }
    for (const entry of history) {
      const row = document.createElement('div');
      row.className = entry.mode === 'word' ? 'history-item word-mistake' : 'history-item';
      row.innerHTML = '<span class="history-symbol"></span><span class="history-answers">' +
        '<span class="history-answer"></span> <span class="history-expected"></span></span>' +
        '<span class="history-time"></span>';
      findElement('.history-symbol', row).textContent = entry.script === 'katakana'
        ? kanaCatalog.toKatakana(entry.kana) : entry.kana;
      findElement('.history-answer', row).textContent = entry.answer;
      findElement('.history-expected', row).textContent = '(' + entry.expected + ')';
      findElement('.history-time', row).textContent = new Date(entry.time)
        .toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
      list.append(row);
    }
  }

  function renderAnalysisList(id: string, entries: HTMLElement[][]) {
    const list = $(id);
    list.hidden = entries.length === 0;
    $(`${id}-empty`).hidden = entries.length > 0;
    list.replaceChildren(...entries.map(parts => {
      const item = document.createElement('li');
      item.append(...parts);
      return item;
    }));
  }

  function renderAnalysis(analysis: MistakeAnalysis) {
    function label(className: string, text: string) {
      const span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      return span;
    }

    function row(...content: HTMLElement[]) {
      const line = document.createElement('div');
      line.className = 'analysis-row';
      line.append(...content);
      return line;
    }

    function symbol(kana: string, reading?: string) {
      const item = document.createElement('span');
      item.className = 'analysis-symbol';
      item.append(label('analysis-kana', kana));
      if (reading) item.append(label('analysis-romaji', reading));
      return item;
    }

    $('common-mistakes-headings').hidden = analysis.commonMistakes.length === 0;
    renderAnalysisList('common-mistakes', analysis.commonMistakes.map(({prompt, answer, expected}) => {
      return [row(symbol(prompt, expected), label('analysis-reading', `“${answer}”`))];
    }));

    renderAnalysisList('mix-ups', analysis.mixUps.map(({first, second, firstReading, secondReading, script}) => {
      const displayKana = script === 'katakana' ? kanaCatalog.toKatakana : (kana: string) => kana;
      return [row(
        symbol(displayKana(first), firstReading),
        label('analysis-arrow', ' ↔ '),
        symbol(displayKana(second), secondReading)
      )];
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
    const {attempts, correct, streak, best, history, stats, speed} = state;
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
    renderHistory(history);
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

  return {render, renderAnalysis, toggleSort, toggleMetric};
})();
