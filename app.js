(() => {
  const $ = id => document.getElementById(id);
  const answerInput = $('answer');
  const feedback = $('feedback');
  const nextButton = $('next');
  const scriptButtons = document.querySelectorAll('[data-script]');

  let script = 'both';
  let currentScript = 'hiragana';
  let current;
  let locked = false;
  let quizTimer;

  function nextQuestion() {
    clearTimeout(quizTimer);
    locked = false;
    current = progress.selectQuestion();
    currentScript = script === 'both' ? (Math.random() < 0.5 ? 'hiragana' : 'katakana') : script;
    $('kana').textContent = currentScript === 'katakana' ? kanaCatalog.toKatakana(current.kana) : current.kana;
    settings.applyQuestionFont();
    $('category').textContent = current.category.toUpperCase();
    $('progress').textContent = `QUESTION ${String(progress.state.attempts + 1).padStart(2, '0')}`;
    answerInput.value = '';
    answerInput.disabled = false;
    feedback.textContent = '';
    feedback.className = 'feedback';
    nextButton.hidden = true;
    answerInput.focus();
  }

  function checkAnswer() {
    if (locked || settings.dialog.open) return;
    clearTimeout(quizTimer);

    const answer = answerInput.value.trim().toLowerCase();
    if (!answer) return;

    if (!kanaCatalog.acceptedAnswers(current).includes(answer)) {
      // Base the delay on the guess so it gives no clue about the expected answer.
      const delay = [1000, 500, 250][Math.min(answer.length, 3) - 1];
      quizTimer = setTimeout(showIncorrect, delay * settings.answerSpeed);
      return;
    }

    locked = true;
    progress.recordCorrect(current);
    feedback.textContent = 'Correct — nice recall.';
    feedback.className = 'feedback correct';
    answerInput.disabled = true;
    statsView.render(progress.state, script);
    quizTimer = setTimeout(nextQuestion, 650);
  }

  function showIncorrect() {
    const answer = answerInput.value.trim().toLowerCase();
    if (locked || !answer) return;

    locked = true;
    progress.recordIncorrect(current, currentScript, answer);
    feedback.innerHTML = `Not quite. The answer is <strong>${current.romaji}</strong>`;
    feedback.className = 'feedback incorrect';
    answerInput.disabled = true;
    nextButton.hidden = false;
    statsView.render(progress.state, script);
  }

  scriptButtons.forEach(button => {
    button.onclick = () => {
      scriptButtons.forEach(choice => choice.classList.remove('active'));
      button.classList.add('active');
      script = button.dataset.script;
      statsView.render(progress.state, script);
      nextQuestion();
    };
  });

  $('settings-button').onclick = () => {
    if (!locked) clearTimeout(quizTimer);
    settings.dialog.showModal();
  };
  settings.dialog.addEventListener('close', checkAnswer);
  $('reset-progress').onclick = () => {
    if (confirm('Reset all local progress?')) {
      progress.reset();
      location.reload();
    }
  };
  $('statsSort').onclick = () => statsView.toggleSort(progress.state, script);

  answerInput.addEventListener('input', checkAnswer);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || settings.dialog.open || nextButton.hidden) return;
    if (document.activeElement.matches('button, a')) return;

    event.preventDefault();
    nextQuestion();
  });
  nextButton.onclick = nextQuestion;

  settings.initialize();
  statsView.render(progress.state, script);
  nextQuestion();
})();
