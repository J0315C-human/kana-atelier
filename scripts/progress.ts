import {kanaCatalog} from './kana.js';
import {loadMistakeAnalysis, recordForAnalysis, summarizeMistakes} from './mistake-analysis.js';
import {wordQuiz} from './words.js';
import {readProgress} from './progress-data.js';
import type {PracticeSummary, QuizResponse, SpeedSummary, Summary} from './progress-data.js';
import type {KanaCategory, KanaSymbol, Question, QuizMode, Script, ScriptChoice, UnitScore} from './quiz-types.js';

export type FontStatsView = 'strong' | 'weak';

export interface FontPerformance {
  font: string;
  attempts: number;
  mistakes: number;
}

export const progress = (() => {
  const storageKey = 'kana-atelier-progress-v3';
  const state = readProgress(storageKey);
  const analysis = loadMistakeAnalysis(state.analysis, state.responses);
  const rebuiltAnalysis = state.analysis !== analysis;
  state.analysis = analysis;

  const emptySpeed = (): SpeedSummary => ({totalMs: 0, units: 0, symbols: {}});
  const speed = {both: emptySpeed(), hiragana: emptySpeed(), katakana: emptySpeed()};
  const fontStats = {
    both: new Map<string, FontPerformance>(),
    hiragana: new Map<string, FontPerformance>(),
    katakana: new Map<string, FontPerformance>()
  };
  const capAnswerTime = (milliseconds: number) => Math.min(60000, Math.max(0, Math.round(milliseconds)));

  function addFontAttempt({font, script, correct}: QuizResponse) {
    if (font === null) return;
    for (const counts of [fontStats.both, fontStats[script]]) {
      const performance = counts.get(font) ?? {font, attempts: 0, mistakes: 0};
      performance.attempts++;
      if (!correct) performance.mistakes++;
      counts.set(font, performance);
    }
  }

  function rankFonts(script: ScriptChoice, view: FontStatsView) {
    const showWeak = view === 'weak';
    const direction = showWeak ? -1 : 1;
    return [...fontStats[script].values()]
      .filter(({attempts, mistakes}) => attempts >= 3 && (!showWeak || mistakes > 0))
      .sort((a, b) => direction * (a.mistakes / a.attempts - b.mistakes / b.attempts) ||
        b.attempts - a.attempts || a.font.localeCompare(b.font))
      .slice(0, 5);
  }

  function addSpeed(target: SpeedSummary, response: QuizResponse) {
    if (!response.correct) return;
    const unitMs = response.timeToAnswer / response.symbols.length;
    target.totalMs += response.timeToAnswer;
    target.units += response.symbols.length;
    for (const key of response.symbols) {
      const symbol = target.symbols[key] || {totalMs: 0, count: 0};
      symbol.totalMs += unitMs;
      symbol.count++;
      target.symbols[key] = symbol;
    }
  }

  let cappedSavedTimes = false;
  for (const response of state.responses) {
    const capped = capAnswerTime(response.timeToAnswer);
    if (capped !== response.timeToAnswer) {
      response.timeToAnswer = capped;
      cappedSavedTimes = true;
    }
    addSpeed(speed.both, response);
    addSpeed(speed[response.script], response);
    addFontAttempt(response);
  }
  if (cappedSavedTimes || (rebuiltAnalysis && state.responses.length > 0)) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Keep the rebuilt analysis available for this session if storage is full.
    }
  }

  function summary(scriptChoice: ScriptChoice): PracticeSummary {
    const data: Summary = scriptChoice === 'both' ? state : state.byScript[scriptChoice];
    return {...data, speed: speed[scriptChoice]};
  }

  function weight(symbol: KanaSymbol) {
    const stats = state.stats[symbol.kana];
    if (!stats?.total) return 1000000; // prioritize unseen characters
    const accuracy = stats.correct / stats.total;
    return Math.max(1, Math.round(1 + (1 - accuracy) * 5));
  }

  function drawWeighted<T>(items: readonly T[], getWeight: (item: T) => number): T | null {
    const weights = items.map(getWeight);
    let draw = Math.random() * weights.reduce((sum, value) => sum + value, 0);
    for (let index = 0; index < items.length; index++) {
      draw -= weights[index];
      if (draw < 0) return items[index];
    }
    return items[items.length - 1] ?? null;
  }

  function selectQuestion(
    mode: QuizMode,
    scriptChoice: ScriptChoice,
    categories: readonly KanaCategory[]
  ): Question | null {
    const scripts: Script[] = scriptChoice === 'both' ? ['hiragana', 'katakana'] : [scriptChoice];

    if (mode === 'word') {
      const pools = scripts.map(script => wordQuiz.pool(script).filter(word =>
        word.units.every(({symbol}) => categories.includes(symbol.category))
      )).filter(words => words.length);
      if (!pools.length) return null;
      const words = pools.length === 1 ? pools[0] : pools[Math.floor(Math.random() * pools.length)];
      return drawWeighted(words, ({units}) =>
        units.reduce((sum, unit) => sum + weight(unit.symbol), 0) / units.length
      );
    }

    const eligible = kanaCatalog.items.filter(item => categories.includes(item.category));
    const item = drawWeighted(eligible, weight);
    if (!item) return null;
    const script = scripts.length === 1 ? scripts[0] : scripts[Math.floor(Math.random() * scripts.length)];
    const prompt = script === 'katakana' ? kanaCatalog.toKatakana(item.kana) : item.kana;
    return {...item, prompt, script, mode: 'character', units: [{symbol: item}]};
  }

  function recordIn(
    summary: Summary,
    question: Question,
    correct: boolean,
    answer: string,
    scores: readonly UnitScore[]
  ) {
    question.units.forEach(({symbol}, index) => {
      if (scores[index] === null) return;
      const {kana} = symbol;
      const stats = summary.stats[kana] || {correct: 0, total: 0};
      stats.total++;
      if (scores[index]) stats.correct++;
      summary.stats[kana] = stats;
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

  function record(question: Question, correct: boolean, answer: string, timeToAnswer: number, font: string | null) {
    const wordMistake = !correct && question.mode === 'word'
      ? wordQuiz.analyzeMistake(question.units, answer)
      : null;
    const scores = correct ? question.units.map(() => true)
      : wordMistake?.scores ?? [false];
    recordIn(state, question, correct, answer, scores);
    recordIn(state.byScript[question.script], question, correct, answer, scores);
    const response: QuizResponse = {
      script: question.script, mode: question.mode, prompt: question.prompt,
      answer, correct, timeToAnswer: capAnswerTime(timeToAnswer), font,
      symbols: question.units.map(({symbol}) => symbol.kana)
    };
    state.responses.push(response);
    recordForAnalysis(analysis, response, wordMistake?.mistakes);
    addSpeed(speed.both, response);
    addSpeed(speed[question.script], response);
    addFontAttempt(response);
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function reset() {
    localStorage.removeItem(storageKey);
  }

  return {
    summary, selectQuestion, record, reset, rankFonts,
    mistakes: (script: ScriptChoice) => summarizeMistakes(analysis, script)
  };
})();
