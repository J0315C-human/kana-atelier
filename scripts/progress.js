const progress = (() => {
  const storageKey = 'kana-atelier-progress-v1';
  const state = JSON.parse(localStorage.getItem(storageKey) || 'null') || {
    stats: {},
    attempts: 0,
    correct: 0,
    streak: 0,
    best: 0,
    history: []
  };
  state.history = state.history || [];

  function save() {
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function selectQuestion() {
    const weighted = kanaCatalog.items.flatMap(item => {
      const stats = state.stats[item.romaji] || {correct: 0, total: 0};
      const accuracy = stats.total ? stats.correct / stats.total : 0;
      const weight = Math.max(1, Math.round(1 + (1 - accuracy) * 5));
      return Array(weight).fill(item);
    });
    return weighted[Math.floor(Math.random() * weighted.length)];
  }

  function recordCorrect(item) {
    const stats = state.stats[item.romaji] || {correct: 0, total: 0};
    stats.correct++;
    stats.total++;
    state.stats[item.romaji] = stats;
    state.attempts++;
    state.correct++;
    state.streak++;
    state.best = Math.max(state.best, state.streak);
    save();
  }

  function recordIncorrect(item, script, answer) {
    const stats = state.stats[item.romaji] || {correct: 0, total: 0};
    stats.total++;
    state.stats[item.romaji] = stats;
    state.attempts++;
    state.streak = 0;
    state.history.unshift({kana: item.kana, script, answer, expected: item.romaji, time: Date.now()});
    state.history = state.history.slice(0, 12);
    save();
  }

  function reset() {
    localStorage.removeItem(storageKey);
  }

  return {state, selectQuestion, recordCorrect, recordIncorrect, reset};
})();
