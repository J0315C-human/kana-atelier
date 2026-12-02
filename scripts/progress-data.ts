import {fontOptions} from './quiz-fonts.js';
import {isQuizMode, isScript} from './quiz-types.js';
import type {QuizMode, Script} from './quiz-types.js';
import {isRecord, readStoredJson} from './storage.js';

export interface SymbolAccuracy {
  correct: number;
  total: number;
}

export interface Mistake {
  mode: QuizMode;
  script: Script;
  kana: string;
  answer: string;
  expected: string;
  time: number;
}

export interface QuizResponse {
  mode: QuizMode;
  script: Script;
  prompt: string;
  answer: string;
  correct: boolean;
  timeToAnswer: number;
  font: string | null;
  symbols: string[];
}

export interface Summary {
  stats: Partial<Record<string, SymbolAccuracy>>;
  attempts: number;
  correct: number;
  streak: number;
  best: number;
  history: Mistake[];
}

export interface SavedProgress extends Summary {
  byScript: Record<Script, Summary>;
  responses: QuizResponse[];
  analysis: unknown;
}

export interface SpeedSummary {
  totalMs: number;
  units: number;
  symbols: Partial<Record<string, {totalMs: number; count: number}>>;
}

export interface PracticeSummary extends Summary {
  speed: SpeedSummary;
}

function isMistake(value: unknown): value is Mistake {
  return isRecord(value) && isQuizMode(value.mode) && isScript(value.script) &&
    typeof value.kana === 'string' && typeof value.answer === 'string' &&
    typeof value.expected === 'string' && typeof value.time === 'number';
}

function isResponse(value: unknown): value is Omit<QuizResponse, 'font'> & {font?: unknown} {
  return isRecord(value) && isQuizMode(value.mode) && isScript(value.script) &&
    typeof value.prompt === 'string' && typeof value.answer === 'string' &&
    typeof value.correct === 'boolean' && typeof value.timeToAnswer === 'number' &&
    Array.isArray(value.symbols) && value.symbols.length > 0 &&
    value.symbols.every((symbol: unknown) => typeof symbol === 'string');
}

function readSummary(value: unknown): Summary {
  const data = isRecord(value) ? value : {};
  const stats: Summary['stats'] = {};
  if (isRecord(data.stats)) {
    for (const [kana, counts] of Object.entries(data.stats)) {
      if (isRecord(counts) && typeof counts.correct === 'number' && typeof counts.total === 'number') {
        stats[kana] = {correct: counts.correct, total: counts.total};
      }
    }
  }
  return {
    stats,
    attempts: typeof data.attempts === 'number' ? data.attempts : 0,
    correct: typeof data.correct === 'number' ? data.correct : 0,
    streak: typeof data.streak === 'number' ? data.streak : 0,
    best: typeof data.best === 'number' ? data.best : 0,
    history: Array.isArray(data.history) ? data.history.filter(isMistake) : []
  };
}

export function readProgress(key: string): SavedProgress {
  const saved = readStoredJson(key);
  const data = isRecord(saved) ? saved : {};
  const byScript = isRecord(data.byScript) ? data.byScript : {};
  return {
    ...readSummary(data),
    byScript: {
      hiragana: readSummary(byScript.hiragana),
      katakana: readSummary(byScript.katakana)
    },
    analysis: data.analysis,
    responses: Array.isArray(data.responses) ? data.responses.filter(isResponse).map(response => ({
      ...response,
      font: typeof response.font === 'string' && fontOptions.has(response.font) ? response.font : null
    })) : []
  };
}
