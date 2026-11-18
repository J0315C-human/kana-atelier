const progress = (() => {
  const storageKey = 'kana-atelier-progress-v1';
  const emptySummary = () => ({
    stats: {}, attempts: 0, correct: 0, streak: 0, best: 0, history: []
  });
  const state = JSON.parse(localStorage.getItem(storageKey) || 'null') || emptySummary();
  state.history = state.history || [];
  state.byScript = state.byScript || {};
  for (const script of ['hiragana', 'katakana']) {
    state.byScript[script] = state.byScript[script] || {
      ...emptySummary(),
      // Older progress only has combined totals, but mistakes include their script.
      history: state.history.filter(entry => entry.script === script)
    };
  }

  function summary(scriptChoice) {
    return scriptChoice === 'both' ? state : state.byScript[scriptChoice];
  }

  function weight(symbol) {
    const stats = state.stats[symbol.key || symbol.romaji];
    const accuracy = stats && stats.total ? stats.correct / stats.total : 0;
    return Math.max(1, Math.round(1 + (1 - accuracy) * 5));
  }

  function selectQuestion(mode, scriptChoice) {
    const chooseScript = () => scriptChoice === 'both'
      ? (Math.random() < 0.5 ? 'hiragana' : 'katakana') : scriptChoice;

    if (mode === 'word') {
      const words = wordQuiz.pool(chooseScript());
      const weights = words.map(({units}) =>
        units.reduce((sum, unit) => sum + weight(unit.symbol), 0) / units.length
      );
      let draw = Math.random() * weights.reduce((sum, value) => sum + value, 0);
      for (let index = 0; index < words.length; index++) {
        draw -= weights[index];
        if (draw < 0) return words[index];
      }
      return words[words.length - 1];
    }

    const weighted = kanaCatalog.items.flatMap(item => Array(weight(item)).fill(item));
    const item = weighted[Math.floor(Math.random() * weighted.length)];
    const script = chooseScript();
    const prompt = script === 'katakana' ? kanaCatalog.toKatakana(item.kana) : item.kana;
    return {...item, prompt, script, mode, units: [{symbol: item}]};
  }

  function recordIn(summary, question, correct, answer, scores) {
    question.units.forEach(({symbol}, index) => {
      if (scores[index] === null) return;
      const key = symbol.key || symbol.romaji;
      const stats = summary.stats[key] || {correct: 0, total: 0};
      stats.total++;
      if (scores[index]) stats.correct++;
      summary.stats[key] = stats;
    });
    summary.attempts++;
    if (correct) {
      summary.correct++;
      summary.streak++;
      summary.best = Math.max(summary.best, summary.streak);
    } else {
      summary.streak = 0;
      summary.history.unshift({
        mode: question.mode, kana: question.prompt, script: question.script,
        answer, expected: question.romaji, time: Date.now()
      });
      summary.history = summary.history.slice(0, 12);
    }
  }

  function record(question, correct, answer) {
    const scores = correct ? question.units.map(() => true)
      : question.mode === 'word' ? wordQuiz.scoreMistake(question.units, answer) : [false];
    recordIn(state, question, correct, answer, scores);
    recordIn(state.byScript[question.script], question, correct, answer, scores);
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function reset() {
    localStorage.removeItem(storageKey);
  }

  return {state, summary, selectQuestion, record, reset};
})();
