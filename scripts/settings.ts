import {byId as $} from './dom.js';
import {createFontSettings} from './font-settings.js';
import {isKanaCategory} from './quiz-types.js';
import type {KanaCategory, QuizMode} from './quiz-types.js';
import {isRecord, readStoredJson} from './storage.js';

export type Metric = 'accuracy' | 'speed';
type SortOrder = 'best' | 'worst';

interface SavedSettings {
  mode: QuizMode;
  categories: KanaCategory[];
  answerSpeed: string;
  quizFonts: string[];
  appFont: string;
  metric: Metric;
  sortOrder: SortOrder;
}

export const settings = (() => {
  const storageKey = 'kana-atelier-settings-v2';
  const dialog = $('settings-dialog', HTMLDialogElement);
  const speedControl = $('answer-speed', HTMLSelectElement);
  const modeControl = $('quiz-mode', HTMLSelectElement);
  const categoryControls = [...$('kana-categories').querySelectorAll('input')];
  const stored = readStoredJson(storageKey);
  const savedSettings = isRecord(stored) ? stored : {};
  const fonts = createFontSettings(savedSettings);
  let metric: Metric = savedSettings.metric === 'speed' ? 'speed' : 'accuracy';
  let sortOrder: SortOrder = savedSettings.sortOrder === 'worst' ? 'worst' : 'best';
  modeControl.value = savedSettings.mode === 'word' ? 'word' : 'character';
  speedControl.disabled = modeControl.value === 'word';
  const savedSpeed = savedSettings.answerSpeed;
  if (typeof savedSpeed === 'string' && [...speedControl.options].some(option => option.value === savedSpeed)) {
    speedControl.value = savedSpeed;
  }
  const savedCategories = new Set<string>(
    Array.isArray(savedSettings.categories) ? savedSettings.categories.filter(isKanaCategory) : []
  );
  if (categoryControls.some(control => savedCategories.has(control.value))) {
    for (const control of categoryControls) {
      control.checked = savedCategories.has(control.value);
    }
  }

  function selectedCategories() {
    return categoryControls.filter(control => control.checked).map(control => control.value).filter(isKanaCategory);
  }

  function updateCategoryControls() {
    const onlyOne = selectedCategories().length === 1;
    for (const control of categoryControls) {
      control.disabled = onlyOne && control.checked;
    }
  }

  function selectedMode(): QuizMode {
    return modeControl.value === 'word' ? 'word' : 'character';
  }

  function saveSettings() {
    const data: SavedSettings = {
      mode: selectedMode(),
      categories: selectedCategories(),
      answerSpeed: speedControl.value,
      quizFonts: fonts.quizFonts,
      appFont: fonts.appFont,
      metric,
      sortOrder
    };
    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  function initialize() {
    fonts.initialize(saveSettings);
    modeControl.addEventListener('change', () => {
      speedControl.disabled = modeControl.value === 'word';
      saveSettings();
    });
    speedControl.addEventListener('change', saveSettings);
    $('kana-categories').addEventListener('change', () => {
      updateCategoryControls();
      saveSettings();
    });
    updateCategoryControls();
  }

  return {
    dialog,
    get mode() { return selectedMode(); },
    get categories() { return selectedCategories(); },
    get answerSpeed() { return Number(speedControl.value); },
    get metric() { return metric; },
    get sortOrder() { return sortOrder; },
    setMetric(value: Metric) {
      metric = value;
      saveSettings();
    },
    setSortOrder(value: SortOrder) {
      sortOrder = value;
      saveSettings();
    },
    applyQuestionFont: fonts.applyQuestionFont,
    initialize
  };
})();
