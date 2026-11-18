(() => {
  const $ = id => document.getElementById(id);
  const answerInput = $('answer');
  const feedback = $('feedback');
  const nextButton = $('next');
  const scriptButtons = document.querySelectorAll('[data-script]');

  let script = 'both';
  let current;
  let locked = false;
  let quizTimer;
  let modeChanged = false;

  function nextQuestion() {
    clearTimeout(quizTimer);
    locked = false;
    current = progress.selectQuestion(settings.mode, script);
    const isWord = current.mode === 'word';
    $('answer-hint').hidden = isWord;
    $('kana').classList.toggle('word-prompt', isWord);
    $('kana').textContent = current.prompt;
    settings.applyQuestionFont();
    $('category').textContent = (isWord ? 'Word' : current.category).toUpperCase();
    $('progress').textContent = `QUESTION ${String(progress.summary(script).attempts + 1).padStart(2, '0')}`;
    answerInput.value = '';
    answerInput.disabled = false;
    feedback.textContent = '';
    feedback.className = 'feedback';
    nextButton.hidden = true;
    answerInput.focus();
  }

  function checkAnswer() {
    if (locked || settings.dialog.open || current.mode === 'word') return;
    clearTimeout(quizTimer);

    const answer = answerInput.value.trim().toLowerCase();
    if (!answer) return;

    if (!kanaCatalog.acceptedAnswers(current).includes(answer)) {
      // Base the delay on the guess so it gives no clue about the expected answer.
      const delay = [1000, 500, 250][Math.min(answer.length, 3) - 1];
      quizTimer = setTimeout(showIncorrect, delay * settings.answerSpeed);
      return;
    }

    showCorrect(answer);
  }

  function showCorrect(answer) {
    locked = true;
    progress.record(current, true, answer);
    feedback.textContent = 'Correct — nice recall.';
    feedback.className = 'feedback correct';
    answerInput.disabled = true;
    statsView.render(progress.summary(script), script);
    quizTimer = setTimeout(nextQuestion, 650);
  }

  function showIncorrect() {
    const answer = answerInput.value.trim().toLowerCase();
    if (locked || !answer) return;

    locked = true;
    progress.record(current, false, answer);
    feedback.innerHTML = `Not quite. The answer is <strong>${current.romaji}</strong>`;
    feedback.className = 'feedback incorrect';
    answerInput.disabled = true;
    nextButton.hidden = false;
    statsView.render(progress.summary(script), script);
  }

  scriptButtons.forEach(button => {
    button.onclick = () => {
      scriptButtons.forEach(choice => choice.classList.remove('active'));
      button.classList.add('active');
      script = button.dataset.script;
      statsView.render(progress.summary(script), script);
      nextQuestion();
    };
  });

  $('settings-button').onclick = () => {
    if (!locked) clearTimeout(quizTimer);
    settings.dialog.showModal();
  };
  $('quiz-mode').addEventListener('change', () => {
    clearTimeout(quizTimer);
    modeChanged = true;
  });
  settings.dialog.addEventListener('close', () => {
    if (modeChanged) {
      modeChanged = false;
      nextQuestion();
    } else {
      checkAnswer();
    }
  });
  $('reset-progress').onclick = () => {
    if (confirm('Reset all local progress?')) {
      progress.reset();
      location.reload();
    }
  };
  $('statsSort').onclick = () => statsView.toggleSort(progress.summary(script), script);

  function submitAnswer() {
    if (locked || settings.dialog.open) return;
    const answer = answerInput.value.trim().toLowerCase();
    if (!answer) return;
    clearTimeout(quizTimer);
    const accepted = current.mode === 'word'
      ? wordQuiz.accepts(current.units, answer)
      : kanaCatalog.acceptedAnswers(current).includes(answer);
    if (accepted) showCorrect(answer);
    else showIncorrect();
  }

  answerInput.addEventListener('input', checkAnswer);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || settings.dialog.open || event.isComposing) return;
    if (event.repeat) return;
    if (!locked && event.target === answerInput) {
      event.preventDefault();
      submitAnswer();
      return;
    }
    if (nextButton.hidden) return;
    if (document.activeElement.matches('button, a')) return;

    event.preventDefault();
    nextQuestion();
  });
  nextButton.onclick = nextQuestion;

  settings.initialize();
  statsView.render(progress.summary(script), script);
  nextQuestion();
})();
