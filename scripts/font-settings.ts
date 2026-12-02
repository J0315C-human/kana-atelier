import {byId as $} from './dom.js';
import {kanaCatalog} from './kana.js';
import {wordQuiz} from './words.js';

const fontOptions = new Map([
  ['Shippori Mincho', 'serif'],
  ['Noto Serif JP', 'serif'],
  ['Klee One', 'cursive'],
  ['Noto Sans JP', 'sans-serif'],
  ['Zen Maru Gothic', 'sans-serif'],
  ['Dela Gothic One', 'sans-serif'],
  ['Kaisei Decol', 'serif'],
  ['Potta One', 'cursive'],
  ['DotGothic16', 'sans-serif'],
  ['Hachi Maru Pop', 'cursive'],
  ['Rampart One', 'cursive'],
  ['Reggae One', 'cursive'],
  ['WDXL Lubrifont SC', 'sans-serif'],
  ['Yuji Boku', 'serif']
]);

function fontFamily(name: string) {
  return `'${name}', ${fontOptions.get(name)}`;
}

export function createFontSettings(saved: Record<string, unknown>) {
  const dialog = $('font-settings-dialog', HTMLDialogElement);
  const openButton = $('open-font-settings', HTMLButtonElement);
  const quizControl = $('quiz-fonts');
  const appControl = $('app-font', HTMLSelectElement);
  const appPreview = $('app-font-preview');
  const fonts = [...fontOptions.keys()];
  const storedQuizFonts = Array.isArray(saved.quizFonts) ? saved.quizFonts : [];
  const savedQuizFonts = fonts.filter(name => storedQuizFonts.includes(name));
  let quizFonts = new Set(savedQuizFonts.length ? savedQuizFonts : fonts);
  const savedAppFont = saved.appFont ?? saved.font;
  const appFont = typeof savedAppFont === 'string' && fontOptions.has(savedAppFont)
    ? savedAppFont : '';
  const kanaCharacters = [...new Set([...kanaCatalog.items, ...wordQuiz.extraSymbols]
    .map(({kana}) => kana + kanaCatalog.toKatakana(kana)).join(''))].join('');

  // Request the web font subsets used by both scripts before the quiz switches fonts.
  const preloadedFonts = new Map(fonts.map(name => [
    name, document.fonts.load(`16px "${name}"`, kanaCharacters).catch(() => [])
  ]));
  let questionFont = '';
  let fontRequest = 0;

  async function applyQuestionFont() {
    const choices = [...quizFonts];
    const name = choices[Math.floor(Math.random() * choices.length)];
    questionFont = name;
    const request = ++fontRequest;
    await preloadedFonts.get(name);
    if (request === fontRequest) $('kana').style.fontFamily = fontFamily(name);
  }

  function applyAppFont() {
    const style = document.documentElement.style;
    if (appControl.value) style.setProperty('--app-font', fontFamily(appControl.value));
    else style.removeProperty('--app-font');
  }

  function initialize(save: () => void) {
    const checkboxes = fonts.map(name => {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = name;
      const label = document.createElement('label');
      const preview = document.createElement('span');
      preview.className = 'font-preview';
      preview.lang = 'ja';
      preview.setAttribute('aria-hidden', 'true');
      preview.textContent = appPreview.textContent;
      preview.style.fontFamily = fontFamily(name);
      const title = document.createElement('span');
      title.textContent = name;
      label.append(checkbox, title, preview);
      quizControl.append(label);
      appControl.add(new Option(name, name));
      return checkbox;
    });

    function updateCheckboxes() {
      for (const checkbox of checkboxes) {
        checkbox.checked = quizFonts.has(checkbox.value);
        checkbox.disabled = quizFonts.size === 1 && checkbox.checked;
      }
    }

    function updateQuizFonts(selection: string[]) {
      quizFonts = new Set(selection.length ? selection : fonts.slice(0, 1));
      updateCheckboxes();
      if (!quizFonts.has(questionFont)) void applyQuestionFont();
      save();
    }

    updateCheckboxes();
    appControl.value = appFont;
    applyAppFont();
    openButton.onclick = () => dialog.showModal();
    dialog.addEventListener('close', () => openButton.focus());
    quizControl.addEventListener('change', () => {
      updateQuizFonts(checkboxes.filter(checkbox => checkbox.checked).map(checkbox => checkbox.value));
    });
    $('select-all-quiz-fonts').addEventListener('click', () => updateQuizFonts(fonts));
    $('invert-quiz-fonts').addEventListener('click', () => {
      updateQuizFonts(fonts.filter(name => !quizFonts.has(name)));
    });
    appControl.addEventListener('change', () => {
      applyAppFont();
      save();
    });
  }

  return {
    initialize,
    applyQuestionFont,
    get quizFonts() { return [...quizFonts]; },
    get appFont() { return appControl.value; }
  };
}
