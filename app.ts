import {byId as $, findElement} from './scripts/dom.js';
import {kanaCatalog} from './scripts/kana.js';
import {progress} from './scripts/progress.js';
import type {FontStatsView} from './scripts/progress.js';
import {fontFamily} from './scripts/quiz-fonts.js';
import {isScript} from './scripts/quiz-types.js';
import type {Question, ScriptChoice} from './scripts/quiz-types.js';
import {settings} from './scripts/settings.js';
import {statsView} from './scripts/stats-view.js';
import {wordQuiz} from './scripts/words.js';

type QuizState =
  | {status: 'unavailable'}
  | {status: 'loading'}
  | {status: 'answering'; question: Question; font: string | null}
  | {status: 'correct'}
  | {status: 'incorrect'};

interface PendingAction {
  callback: () => void;
  remaining: number;
  startedAt: number | null;
}

(() => {
  const prompt = $('kana');
  const answerInput = $('answer', HTMLInputElement);
  const feedback = $('feedback');
  const nextButton = $('next', HTMLButtonElement);
  const quizCard = findElement('.quiz-card');
  const quizContent = $('quiz-content');
  const pauseScreen = $('pause-screen');
  const pauseButton = $('pause-button');
  const resumeButton = $('resume-button');
  const scriptButtons = document.querySelectorAll<HTMLButtonElement>('button[data-script]');

  let script: ScriptChoice = 'both';
  let fontStatsView: FontStatsView = 'weak';
  let quiz: QuizState = {status: 'unavailable'};
  let quizTimer: number | undefined;
  let pendingAction: PendingAction | null = null;
  let questionSettingsChanged = false;
  let manualPaused = true;
  let hasStarted = false;
  let inputVisible = false;
  let questionStartedAt = 0;
  let pausedMs = 0;
  let pauseStartedAt: number | null = null;
  let lastInputDuration = 0;

  function isTimingPaused() {
    return quiz.status === 'loading' || manualPaused || settings.dialog.open || !inputVisible || document.hidden;
  }

  function clearQuizTimer() {
    clearTimeout(quizTimer);
    quizTimer = undefined;
    pendingAction = null;
  }

  function pauseQuizTimer() {
    if (!pendingAction || pendingAction.startedAt === null) return;
    pendingAction.remaining = Math.max(0, pendingAction.remaining - (performance.now() - pendingAction.startedAt));
    pendingAction.startedAt = null;
    clearTimeout(quizTimer);
    quizTimer = undefined;
  }

  function resumeQuizTimer() {
    if (!pendingAction || pendingAction.startedAt !== null || isTimingPaused()) return;
    pendingAction.startedAt = performance.now();
    const {callback, remaining} = pendingAction;
    quizTimer = window.setTimeout(() => {
      pendingAction = null;
      quizTimer = undefined;
      callback();
    }, remaining);
  }

  function scheduleQuiz(callback: () => void, delay: number) {
    clearQuizTimer();
    pendingAction = {callback, remaining: delay, startedAt: null};
    resumeQuizTimer();
  }

  function syncTimingPause() {
    if (isTimingPaused()) {
      if (pauseStartedAt === null) pauseStartedAt = performance.now();
      pauseQuizTimer();
      return;
    }

    if (pauseStartedAt !== null) {
      pausedMs += performance.now() - pauseStartedAt;
      pauseStartedAt = null;
    }
    resumeQuizTimer();
    if (!pendingAction && quiz.status === 'answering' && quiz.question.mode === 'character' && answerInput.value.trim()) checkAnswer();
  }

  function updateInputVisibility() {
    const bounds = answerInput.getBoundingClientRect();
    inputVisible = !manualPaused && bounds.width > 0 && bounds.height > 0 &&
      bounds.bottom > 0 && bounds.top < window.innerHeight &&
      bounds.right > 0 && bounds.left < window.innerWidth;
    syncTimingPause();
  }

  function setManualPause(paused: boolean) {
    manualPaused = paused;
    if (paused) syncTimingPause();
    else hasStarted = true;

    quizCard.classList.toggle('is-paused', paused);
    quizContent.inert = paused;
    quizContent.setAttribute('aria-hidden', String(paused));
    pauseScreen.hidden = !paused;
    $('pause-message').textContent = hasStarted ? 'Practice paused.' : 'Ready to practice?';
    resumeButton.textContent = hasStarted ? 'Unpause' : 'Begin';
    if (paused) {
      inputVisible = false;
      resumeButton.focus();
    } else {
      updateInputVisibility();
      if (inputVisible && !answerInput.disabled) answerInput.focus();
      else if (inputVisible && !nextButton.hidden) nextButton.focus();
    }
  }

  function answerDuration(now = performance.now()) {
    const currentPause = pauseStartedAt === null ? 0 : now - pauseStartedAt;
    return Math.max(0, now - questionStartedAt - pausedMs - currentPause);
  }

  async function nextQuestion() {
    clearQuizTimer();
    const current = progress.selectQuestion(settings.mode, script, settings.categories);
    const pending: QuizState = {status: 'loading'};
    quiz = current ? pending : {status: 'unavailable'};
    const isWord = settings.mode === 'word';
    $('answer-hint').hidden = isWord;
    prompt.classList.toggle('word-prompt', isWord);
    prompt.textContent = current ? '' : '—';
    answerInput.value = '';
    answerInput.disabled = true;
    feedback.textContent = current ? '' : 'No words match. Choose more kana categories in Settings or switch scripts.';
    feedback.className = 'feedback';
    nextButton.hidden = true;
    if (!current) {
      $('category').textContent = 'Word';
      return;
    }

    const scriptLabel = current.script === 'hiragana' ? 'Hiragana' : 'Katakana';
    const category = current.mode === 'word' ? 'word' : current.category;
    $('category').textContent = `${scriptLabel} - ${category[0].toUpperCase() + category.slice(1)}`;
    const font = await settings.loadQuestionFont(current.prompt);
    if (quiz !== pending) return;

    // Reveal the prompt and start timing only after its font has settled.
    prompt.style.fontFamily = fontFamily(font);
    prompt.textContent = current.prompt;
    quiz = {status: 'answering', question: current, font};
    answerInput.disabled = false;
    if (!manualPaused && !settings.dialog.open) answerInput.focus();
    questionStartedAt = performance.now();
    pausedMs = 0;
    pauseStartedAt = isTimingPaused() ? questionStartedAt : null;
    lastInputDuration = 0;
    if (!manualPaused) updateInputVisibility();
  }

  function checkAnswer() {
    if (quiz.status !== 'answering' || isTimingPaused() || quiz.question.mode === 'word') return;
    const current = quiz.question;
    clearQuizTimer();

    const answer = answerInput.value.trim().toLowerCase();
    if (!answer) return;

    const acceptedAnswers = kanaCatalog.acceptedAnswers(current);
    if (!acceptedAnswers.includes(answer)) {
      const delay = [1000, 500, 250][Math.min(answer.length, 3) - 1];
      const isPartialAnswer = acceptedAnswers.some(reading => reading.startsWith(answer));
      scheduleQuiz(showIncorrect, delay * settings.answerSpeed * (isPartialAnswer ? 4 : 1));
      return;
    }

    showCorrect(answer, lastInputDuration);
  }

  function renderFontStats() {
    statsView.renderFontStats(progress.rankFonts(script, fontStatsView), fontStatsView);
  }

  function renderProgress() {
    const summary = progress.summary(script);
    statsView.render(summary, script);
    statsView.renderAnalysis(summary.history, progress.mistakes(script));
    renderFontStats();
  }

  function showCorrect(answer: string, timeToAnswer: number) {
    if (quiz.status !== 'answering') return;
    const {question: current, font} = quiz;
    quiz = {status: 'correct'};
    progress.record(current, true, answer, timeToAnswer, font);
    feedback.textContent = 'Correct — nice recall.';
    feedback.className = 'feedback correct';
    answerInput.disabled = true;
    renderProgress();
    const speed = settings.answerSpeed;
    const advanceDelay = current.mode === 'character'
      ? speed * (speed >= 2 ? 500 : 650)
      : 650;
    scheduleQuiz(nextQuestion, advanceDelay);
  }

  function showIncorrect(timeToAnswer = lastInputDuration) {
    const answer = answerInput.value.trim().toLowerCase();
    if (quiz.status !== 'answering' || !answer) return;

    const {question: current, font} = quiz;
    quiz = {status: 'incorrect'};
    progress.record(current, false, answer, timeToAnswer, font);
    const readings = current.mode === 'word'
      ? wordQuiz.acceptedAnswers(current)
      : [...kanaCatalog.acceptedAnswers(current)].sort((a, b) => a.length - b.length);
    const expected = document.createElement('strong');
    expected.textContent = new Intl.ListFormat('en-US', {type: 'disjunction'}).format(readings);
    feedback.replaceChildren('Not quite. The answer is ', expected);
    feedback.className = 'feedback incorrect';
    answerInput.disabled = true;
    nextButton.hidden = false;
    renderProgress();
  }

  scriptButtons.forEach(button => {
    button.onclick = () => {
      const selected = button.dataset.script;
      if (selected !== 'both' && !isScript(selected)) return;
      scriptButtons.forEach(choice => choice.classList.remove('active'));
      button.classList.add('active');
      script = selected;
      renderProgress();
      nextQuestion();
    };
  });

  $('settings-button').onclick = () => {
    settings.dialog.showModal();
    syncTimingPause();
  };
  function refreshQuestionOnClose() {
    clearQuizTimer();
    questionSettingsChanged = true;
  }

  $('quiz-mode').addEventListener('change', refreshQuestionOnClose);
  $('kana-categories').addEventListener('change', refreshQuestionOnClose);
  settings.dialog.addEventListener('close', () => {
    if (questionSettingsChanged) {
      questionSettingsChanged = false;
      nextQuestion();
    } else {
      syncTimingPause();
      if (!manualPaused && inputVisible && quiz.status === 'answering') answerInput.focus();
    }
  });
  $('reset-progress').onclick = () => {
    if (confirm('Reset all local progress?')) {
      progress.reset();
      location.reload();
    }
  };
  $('mistakesView').onclick = () => {
    statsView.toggleMistakes(progress.summary(script).history, progress.mistakes(script).commonMistakes);
  };
  $('fontStatsView').onclick = () => {
    fontStatsView = fontStatsView === 'weak' ? 'strong' : 'weak';
    renderFontStats();
  };
  $('statsSort').onclick = () => statsView.toggleSort(progress.summary(script), script);
  $('metricToggle').onclick = () => statsView.toggleMetric(progress.summary(script), script);
  pauseButton.onclick = () => setManualPause(true);
  resumeButton.onclick = () => setManualPause(false);

  function submitAnswer() {
    if (quiz.status !== 'answering' || isTimingPaused()) return;
    const current = quiz.question;
    const answer = answerInput.value.trim().toLowerCase();
    if (!answer) return;
    clearQuizTimer();
    const accepted = current.mode === 'word'
      ? wordQuiz.accepts(current.units, answer)
      : kanaCatalog.acceptedAnswers(current).includes(answer);
    const timeToAnswer = answerDuration();
    if (accepted) showCorrect(answer, timeToAnswer);
    else showIncorrect(timeToAnswer);
  }

  answerInput.addEventListener('input', () => {
    lastInputDuration = answerDuration();
    if (isTimingPaused()) clearQuizTimer();
    checkAnswer();
  });
  new IntersectionObserver(([entry]) => {
    inputVisible = entry.isIntersecting;
    syncTimingPause();
  }).observe(answerInput);
  document.addEventListener('visibilitychange', syncTimingPause);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || isTimingPaused() || event.isComposing) return;
    if (event.repeat) return;
    if (quiz.status === 'answering' && event.target === answerInput) {
      event.preventDefault();
      submitAnswer();
      return;
    }
    if (quiz.status !== 'incorrect') return;
    if (document.activeElement?.matches('button, a')) return;

    event.preventDefault();
    nextQuestion();
  });
  nextButton.onclick = nextQuestion;

  settings.initialize();
  renderProgress();
  nextQuestion();
  resumeButton.focus();
})();
