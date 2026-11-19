const statsView = (() => {
  const $ = id => document.getElementById(id);
  let sortOrder = 'best';

  function renderHistory(history) {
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
      row.querySelector('.history-symbol').textContent = entry.script === 'katakana'
        ? kanaCatalog.toKatakana(entry.kana) : entry.kana;
      row.querySelector('.history-answer').textContent = entry.answer;
      row.querySelector('.history-expected').textContent = '(' + entry.expected + ')';
      row.querySelector('.history-time').textContent = new Date(entry.time)
        .toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
      list.append(row);
    }
  }

  function renderSymbols(stats, script) {
    const counts = {strong: 0, learning: 0, 'needs-work': 0, new: 0};
    const practicedExtras = wordQuiz.extraSymbols.filter(symbol => stats[symbol.key]);
    const symbols = [...kanaCatalog.items, ...practicedExtras].map((item, index) => {
      const result = stats[item.key || item.romaji] || {correct: 0, total: 0};
      const accuracy = result.total ? Math.round(result.correct / result.total * 100) : null;
      const level = accuracy === null ? 'new' : accuracy >= 90 ? 'strong' : accuracy >= 50 ? 'learning' : 'needs-work';
      counts[level]++;
      return {item, index, accuracy, level};
    });

    symbols.sort((a, b) => {
      if (a.accuracy === null) return b.accuracy === null ? a.index - b.index : 1;
      if (b.accuracy === null) return -1;
      const difference = sortOrder === 'best' ? b.accuracy - a.accuracy : a.accuracy - b.accuracy;
      return difference || a.index - b.index;
    });

    $('symbolStats').innerHTML = symbols.map(({item, accuracy, level}) => {
      const kana = script === 'katakana' ? kanaCatalog.toKatakana(item.kana) : item.kana;
      const bar = accuracy === null
        ? '<span class="symbol-bar new">no data</span>'
        : `<span class="symbol-bar ${level}"><i style="width:${accuracy}%"></i></span>`;
      const percentage = accuracy === null ? '' : `${accuracy}%`;
      return `<div class="symbol-row"><span class="symbol-kana">${kana}</span>` +
        `<span class="symbol-romaji">${item.romaji}</span>` +
        bar +
        `<span class="symbol-pct">${percentage}</span></div>`;
    }).join('');

    const breakdown = $('symbolBreakdown');
    Object.entries(counts).forEach(([level, count]) => {
      const segment = breakdown.querySelector(`.${level}`);
      segment.hidden = count === 0;
      segment.style.flexGrow = count;
    });

    $('strongCount').textContent = counts.strong;
    $('learningCount').textContent = counts.learning;
    $('needsWorkCount').textContent = counts['needs-work'];
    $('newCount').textContent = counts.new;
    breakdown.setAttribute(
      'aria-label',
      `Symbol breakdown: ${counts.strong} strong recall, ${counts.learning} still learning, ${counts['needs-work']} need work, ${counts.new} new`
    );
  }

  function render(state, script) {
    const {attempts, correct, streak, best, history, stats} = state;
    const accuracy = attempts ? Math.round(correct / attempts * 100) : 0;
    $('accuracy').textContent = attempts ? `${accuracy}%` : '—';
    $('streak').textContent = streak;
    $('best').textContent = best;
    $('attemptsLabel').textContent = `${attempts} ${attempts === 1 ? 'attempt' : 'attempts'}`;
    renderHistory(history);
    renderSymbols(stats, script);
  }

  function toggleSort(state, script) {
    sortOrder = sortOrder === 'best' ? 'worst' : 'best';
    const current = sortOrder === 'best' ? 'Best first' : 'Worst first';
    const next = sortOrder === 'best' ? 'Worst first' : 'Best first';
    $('statsSort').textContent = `${current} ↕`;
    $('statsSort').setAttribute('aria-label', `Sort stats by symbol: ${current}; click to show ${next}`);
    render(state, script);
  }

  return {render, toggleSort};
})();
