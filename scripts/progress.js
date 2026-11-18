const progress = (() => {
  const storageKey = 'kana-atelier-progress-v1';
  const state = JSON.parse(localStorage.getItem(storageKey) || 'null') || {
    stats: {}, attempts: 0, correct: 0, streak: 0, best: 0, history: []
  };
  state.history = state.history || [];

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

  function record(question, correct, answer) {
    const scores = correct ? question.units.map(() => true)
      : question.mode === 'word' ? wordQuiz.scoreMistake(question.units, answer) : [false];
    question.units.forEach(({symbol}, index) => {
      if (scores[index] === null) return;
      const key = symbol.key || symbol.romaji;
      const stats = state.stats[key] || {correct: 0, total: 0};
      stats.total++;
      if (scores[index]) stats.correct++;
      state.stats[key] = stats;
    });
    state.attempts++;
    if (correct) {
      state.correct++;
      state.streak++;
      state.best = Math.max(state.best, state.streak);
    } else {
      state.streak = 0;
      state.history.unshift({
        mode: question.mode, kana: question.prompt, script: question.script,
        answer, expected: question.romaji, time: Date.now()
      });
      state.history = state.history.slice(0, 12);
    }
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function reset() {
    localStorage.removeItem(storageKey);
  }

  return {state, selectQuestion, record, reset};
})();
