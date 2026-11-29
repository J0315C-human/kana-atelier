import {kanaCatalog} from './kana.js';
import type {QuizResponse} from './progress-data.js';
import {isQuizMode} from './quiz-types.js';
import type {QuizMode, Script, ScriptChoice} from './quiz-types.js';
import {isRecord} from './storage.js';
import {wordQuiz} from './words.js';

const version = 1;
const resultLimit = 5;

interface CommonMistake {
  mode: QuizMode;
  prompt: string;
  answer: string;
  count: number;
}

interface MixUp {
  first: string;
  second: string;
  forward: number;
  reverse: number;
}

interface Counters {
  mistakes: Partial<Record<string, CommonMistake>>;
  mixUps: Partial<Record<string, MixUp>>;
}

interface SavedAnalysis {
  version: typeof version;
  responseCount: number;
  byScript: Record<Script, Counters>;
}

const symbols = new Map(kanaCatalog.items.map(symbol => [symbol.kana, symbol]));
const kanaByReading = new Map<string, string | null>();
for (const symbol of kanaCatalog.items) {
  for (const reading of kanaCatalog.acceptedAnswers(symbol)) {
    // A reading shared by multiple kana cannot identify the intended substitute.
    const previous = kanaByReading.get(reading);
    kanaByReading.set(reading, previous === undefined || previous === symbol.kana ? symbol.kana : null);
  }
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isCounters(value: unknown): value is Counters {
  return isRecord(value) && isRecord(value.mistakes) && isRecord(value.mixUps) &&
    Object.entries(value.mistakes).every(([key, item]) =>
      isRecord(item) && isQuizMode(item.mode) && typeof item.prompt === 'string' &&
      typeof item.answer === 'string' && isCount(item.count) && item.count > 0 &&
      key === JSON.stringify([item.mode, item.prompt, item.answer])
    ) &&
    Object.entries(value.mixUps).every(([key, item]) =>
      isRecord(item) && typeof item.first === 'string' && typeof item.second === 'string' &&
      symbols.has(item.first) && symbols.has(item.second) && item.first < item.second &&
      isCount(item.forward) && isCount(item.reverse) && item.forward + item.reverse > 0 &&
      key === JSON.stringify([item.first, item.second])
    );
}

function isSavedAnalysis(value: unknown, responseCount: number): value is SavedAnalysis {
  return isRecord(value) && value.version === version && value.responseCount === responseCount &&
    isRecord(value.byScript) && isCounters(value.byScript.hiragana) && isCounters(value.byScript.katakana);
}

function addMistake(counters: Counters, response: QuizResponse) {
  const {mode, prompt} = response;
  const answer = response.answer.trim().toLowerCase();
  const mistakeKey = JSON.stringify([mode, prompt, answer]);
  const mistake = counters.mistakes[mistakeKey] ??= {mode, prompt, answer, count: 0};
  mistake.count++;

  if (mode !== 'character') return;
  const expected = response.symbols[0];
  const guessed = kanaByReading.get(answer);
  if (!symbols.has(expected) || !guessed || expected === guessed) return;

  const [first, second] = expected < guessed ? [expected, guessed] : [guessed, expected];
  const pairKey = JSON.stringify([first, second]);
  const pair = counters.mixUps[pairKey] ??= {first, second, forward: 0, reverse: 0};
  if (expected === first) pair.forward++;
  else pair.reverse++;
}

export function loadMistakeAnalysis(saved: unknown, responses: readonly QuizResponse[]) {
  if (isSavedAnalysis(saved, responses.length)) return saved;

  const analysis: SavedAnalysis = {
    version,
    responseCount: responses.length,
    byScript: {
      hiragana: {mistakes: {}, mixUps: {}},
      katakana: {mistakes: {}, mixUps: {}}
    }
  };
  for (const response of responses) {
    if (!response.correct) addMistake(analysis.byScript[response.script], response);
  }
  return analysis;
}

export function recordForAnalysis(analysis: SavedAnalysis, response: QuizResponse) {
  analysis.responseCount++;
  if (!response.correct) addMistake(analysis.byScript[response.script], response);
}

function expectedReading(mistake: CommonMistake, script: Script) {
  if (mistake.mode === 'word') {
    return wordQuiz.pool(script).find(word => word.prompt === mistake.prompt)?.romaji;
  }
  const kana = mistake.prompt.replace(/[ァ-ヶ]/g, glyph => String.fromCharCode(glyph.charCodeAt(0) - 0x60));
  return symbols.get(kana)?.romaji;
}

export function summarizeMistakes(analysis: SavedAnalysis, scriptChoice: ScriptChoice) {
  const scripts: Script[] = scriptChoice === 'both' ? ['hiragana', 'katakana'] : [scriptChoice];
  const mistakes = [];
  const pairs = [];
  for (const script of scripts) {
    const counters = analysis.byScript[script];
    for (const mistake of Object.values(counters.mistakes)) {
      if (mistake && mistake.count >= 2) mistakes.push({...mistake, script});
    }
    for (const pair of Object.values(counters.mixUps)) {
      if (!pair?.forward || !pair.reverse) continue;
      pairs.push({first: pair.first, second: pair.second, script, count: pair.forward + pair.reverse});
    }
  }

  return {
    commonMistakes: mistakes.sort((a, b) => b.count - a.count).slice(0, resultLimit)
      .map(mistake => ({...mistake, expected: expectedReading(mistake, mistake.script)})),
    mixUps: pairs.sort((a, b) => b.count - a.count).slice(0, resultLimit).map(pair => ({
      ...pair,
      firstReading: symbols.get(pair.first)?.romaji ?? '',
      secondReading: symbols.get(pair.second)?.romaji ?? ''
    }))
  };
}

export type MistakeAnalysis = ReturnType<typeof summarizeMistakes>;
