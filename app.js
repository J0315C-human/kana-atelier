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
  let questionStartedAt;
  let pausedMs = 0;
  let pauseStartedAt = null;
  let lastInputDuration = 0;

  function answerDuration(now = performance.now()) {
    const currentPause = pauseStartedAt === null ? 0 : now - pauseStartedAt;
    return Math.max(0, now - questionStartedAt - pausedMs - currentPause);
  }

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
    answerInput.value = '';
    answerInput.disabled = false;
    feedback.textContent = '';
    feedback.className = 'feedback';
    nextButton.hidden = true;
    answerInput.focus();
    questionStartedAt = performance.now();
    pausedMs = 0;
    pauseStartedAt = settings.dialog.open ? questionStartedAt : null;
    lastInputDuration = 0;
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

    showCorrect(answer, lastInputDuration);
  }

  function showCorrect(answer, timeToAnswer) {
    locked = true;
    progress.record(current, true, answer, timeToAnswer);
    feedback.textContent = 'Correct — nice recall.';
    feedback.className = 'feedback correct';
    answerInput.disabled = true;
    statsView.render(progress.summary(script), script);
    quizTimer = setTimeout(nextQuestion, 650);
  }

  function showIncorrect(timeToAnswer = lastInputDuration) {
    const answer = answerInput.value.trim().toLowerCase();
    if (locked || !answer) return;

    locked = true;
    progress.record(current, false, answer, timeToAnswer);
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
    pauseStartedAt = performance.now();
  };
  $('quiz-mode').addEventListener('change', () => {
    clearTimeout(quizTimer);
    modeChanged = true;
  });
  settings.dialog.addEventListener('close', () => {
    if (pauseStartedAt !== null) {
      pausedMs += performance.now() - pauseStartedAt;
      pauseStartedAt = null;
    }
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
  $('metricToggle').onclick = () => statsView.toggleMetric(progress.summary(script), script);

  function submitAnswer() {
    if (locked || settings.dialog.open) return;
    const answer = answerInput.value.trim().toLowerCase();
    if (!answer) return;
    clearTimeout(quizTimer);
    const accepted = current.mode === 'word'
      ? wordQuiz.accepts(current.units, answer)
      : kanaCatalog.acceptedAnswers(current).includes(answer);
    const timeToAnswer = answerDuration();
    if (accepted) showCorrect(answer, timeToAnswer);
    else showIncorrect(timeToAnswer);
  }

  answerInput.addEventListener('input', () => {
    lastInputDuration = answerDuration();
    checkAnswer();
  });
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
