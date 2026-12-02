import {kanaCatalog} from './kana.js';
import type {QuizResponse} from './progress-data.js';
import type {Script, ScriptChoice, WordQuestion} from './quiz-types.js';
import {isRecord} from './storage.js';
import {wordQuiz} from './words.js';
import type {WordUnitMistake} from './words.js';

const version = 3;
const commonMistakeLimit = 10;
const mixUpLimit = 10;

interface CommonMistake {
  kana: string;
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
const wordsByScript: Partial<Record<Script, Map<string, WordQuestion>>> = {};

function findWord(prompt: string, script: Script) {
  const words = wordsByScript[script] ??= new Map(wordQuiz.pool(script).map(word => [word.prompt, word]));
  return words.get(prompt);
}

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
      isRecord(item) && typeof item.kana === 'string' && symbols.has(item.kana) &&
      typeof item.answer === 'string' && isCount(item.count) && item.count > 0 &&
      key === JSON.stringify([item.kana, item.answer])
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

function addKanaMistake(counters: Counters, kana: string, answer: string) {
  if (!symbols.has(kana)) return;
  const mistakeKey = JSON.stringify([kana, answer]);
  const mistake = counters.mistakes[mistakeKey] ??= {kana, answer, count: 0};
  mistake.count++;

  const guessed = kanaByReading.get(answer);
  if (!guessed || kana === guessed) return;
  const [first, second] = kana < guessed ? [kana, guessed] : [guessed, kana];
  const pairKey = JSON.stringify([first, second]);
  const pair = counters.mixUps[pairKey] ??= {first, second, forward: 0, reverse: 0};
  if (kana === first) pair.forward++;
  else pair.reverse++;
}

function addMistake(counters: Counters, response: QuizResponse, unitMistakes?: readonly WordUnitMistake[]) {
  const answer = response.answer.trim().toLowerCase();
  if (response.mode === 'character') {
    addKanaMistake(counters, response.symbols[0], answer);
    return;
  }

  if (!unitMistakes) {
    const word = findWord(response.prompt, response.script);
    if (!word) return;
    unitMistakes = wordQuiz.analyzeMistake(word.units, answer).mistakes;
  }
  for (const mistake of unitMistakes) addKanaMistake(counters, mistake.kana, mistake.answer);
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

export function recordForAnalysis(
  analysis: SavedAnalysis,
  response: QuizResponse,
  unitMistakes?: readonly WordUnitMistake[]
) {
  analysis.responseCount++;
  if (!response.correct) addMistake(analysis.byScript[response.script], response, unitMistakes);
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
    commonMistakes: mistakes.sort((a, b) => b.count - a.count).slice(0, commonMistakeLimit)
      .map(({kana, answer, script}) => ({
        prompt: script === 'katakana' ? kanaCatalog.toKatakana(kana) : kana,
        answer,
        expected: symbols.get(kana)?.romaji
      })),
    mixUps: pairs.sort((a, b) => b.count - a.count).slice(0, mixUpLimit).map(pair => ({
      ...pair,
      firstReading: symbols.get(pair.first)?.romaji ?? '',
      secondReading: symbols.get(pair.second)?.romaji ?? ''
    }))
  };
}

export type MistakeAnalysis = ReturnType<typeof summarizeMistakes>;
