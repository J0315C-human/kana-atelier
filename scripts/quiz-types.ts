export type Script = 'hiragana' | 'katakana';
export type ScriptChoice = Script | 'both';
export type QuizMode = 'character' | 'word';

export const kanaCategories = ['gojuon', 'dakuon', 'combo', 'extended'] as const;
export type KanaCategory = typeof kanaCategories[number];

export interface KanaSymbol {
  kana: string;
  romaji: string;
  category: KanaCategory;
}

interface QuestionDetails {
  prompt: string;
  script: Script;
  romaji: string;
}

export interface CharacterQuestion extends QuestionDetails, KanaSymbol {
  mode: 'character';
  units: [{symbol: KanaSymbol}];
}

export interface WordUnit {
  symbol: KanaSymbol;
  readings: readonly string[];
}

export interface WordQuestion extends QuestionDetails {
  mode: 'word';
  units: WordUnit[];
}

export type Question = CharacterQuestion | WordQuestion;
export type UnitScore = boolean | null;

export function isScript(value: unknown): value is Script {
  return value === 'hiragana' || value === 'katakana';
}

export function isQuizMode(value: unknown): value is QuizMode {
  return value === 'character' || value === 'word';
}

export function isKanaCategory(value: unknown): value is KanaCategory {
  return kanaCategories.some(category => category === value);
}
