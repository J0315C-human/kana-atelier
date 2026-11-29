import {byId as $, findElement} from './dom.js';
import {kanaCatalog} from './kana.js';
import {isKanaCategory} from './quiz-types.js';
import type {KanaCategory, QuizMode} from './quiz-types.js';
import {isRecord, readStoredJson} from './storage.js';
import {wordQuiz} from './words.js';

export type Metric = 'accuracy' | 'speed';
type SortOrder = 'best' | 'worst';

interface SavedSettings {
  mode: QuizMode;
  categories: KanaCategory[];
  answerSpeed: string;
  font: string;
  metric: Metric;
  sortOrder: SortOrder;
}

export const settings = (() => {
  const storageKey = 'kana-atelier-settings-v2';
  const fontOptions = [
    ['Shippori Mincho', "'Shippori Mincho',serif"],
    ['Noto Serif JP', "'Noto Serif JP',serif"],
    ['Klee One', "'Klee One',cursive"],
    ['Noto Sans JP', "'Noto Sans JP',sans-serif"],
    ['Zen Maru Gothic', "'Zen Maru Gothic',sans-serif"],
    ['Random', null]
  ] as const;
  const fontSample = [...kanaCatalog.items, ...wordQuiz.extraSymbols]
    .map(({kana}) => kana + kanaCatalog.toKatakana(kana)).join('');
  const kanaCharacters = [...new Set(fontSample)].join('');

  // Request the web font subsets used by both scripts before the user switches fonts.
  const preloadedFonts = fontOptions.slice(0, -1).map(([name]) =>
    document.fonts.load(`16px "${name}"`, kanaCharacters).catch(() => [])
  );
  let fontRequest = 0;

  const dialog = $('settings-dialog', HTMLDialogElement);
  const speedControl = $('answer-speed', HTMLSelectElement);
  const modeControl = $('quiz-mode', HTMLSelectElement);
  const categoryControls = [...$('kana-categories').querySelectorAll('input')];
  const fontButton = $('fontSwitch');
  const fontLabel = findElement('span', fontButton);
  const header = findElement('.topbar');
  const actions = findElement('.header-actions');
  const brandText = findElement('.brand-copy');
  const stored = readStoredJson(storageKey);
  const savedSettings = isRecord(stored) ? stored : {};
  let metric: Metric = savedSettings.metric === 'speed' ? 'speed' : 'accuracy';
  let sortOrder: SortOrder = savedSettings.sortOrder === 'worst' ? 'worst' : 'best';
  modeControl.value = savedSettings.mode === 'word' ? 'word' : 'character';
  speedControl.disabled = modeControl.value === 'word';
  let fontIndex = Math.max(0, fontOptions.findIndex(([name]) => name === savedSettings.font));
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
      font: fontOptions[fontIndex][0],
      metric,
      sortOrder
    };
    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  function fitFontLabel() {
    // Measure the wide button so a shorter name can reappear at the same viewport width.
    fontLabel.hidden = false;
    const sharesRow = actions.getBoundingClientRect().top < brandText.getBoundingClientRect().bottom;
    const crowdsBrand = sharesRow && Array.from(brandText.children).some(text => text.scrollWidth > text.clientWidth);
    fontLabel.hidden = crowdsBrand || actions.scrollWidth > header.clientWidth;
  }

  function updateFontButton() {
    const name = fontOptions[fontIndex][0];
    fontButton.setAttribute('aria-label', `Change kana font; current font: ${name}`);
    fontLabel.textContent = name;
    fitFontLabel();
  }

  async function applyFont() {
    const request = ++fontRequest;
    const isRandom = fontOptions[fontIndex][1] === null;
    const index = isRandom ? Math.floor(Math.random() * preloadedFonts.length) : fontIndex;
    await preloadedFonts[index];
    if (request !== fontRequest) return;

    const font = fontOptions[index][1];
    if (font === null) return;
    if (isRandom) {
      $('kana').style.fontFamily = font;
      return;
    }

    document.documentElement.style.setProperty('--kana-font', font);
    $('kana').style.fontFamily = '';
  }

  function applyQuestionFont() {
    if (fontOptions[fontIndex][1] === null) applyFont();
  }

  function cycleFont() {
    fontIndex = (fontIndex + 1) % fontOptions.length;
    applyFont();
    updateFontButton();
    saveSettings();
  }

  function initialize() {
    fontButton.onclick = cycleFont;
    new ResizeObserver(fitFontLabel).observe(header);
    document.fonts.addEventListener('loadingdone', fitFontLabel);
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
    if (fontOptions[fontIndex][1] !== null) applyFont();
    updateFontButton();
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
    applyQuestionFont,
    initialize
  };
})();
