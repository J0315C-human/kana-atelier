const STORAGE_KEY = 'kana-atelier-progress-v1';
const SETTINGS_KEY = 'kana-atelier-settings-v1';
const groups = {
  gojuon: [['あ','a'],
    ['い','i'],
    ['う','u'],
    ['え','e'],
    ['お','o'],
    ['か','ka'],
    ['き','ki'],
    ['く','ku'],
    ['け','ke'],
    ['こ','ko'],
    ['さ','sa'],
    ['し','shi'],
    ['す','su'],
    ['せ','se'],
    ['そ','so'],
    ['た','ta'],
    ['ち','chi'],
    ['つ','tsu'],
    ['て','te'],
    ['と','to'],
    ['な','na'],
    ['に','ni'],
    ['ぬ','nu'],
    ['ね','ne'],
    ['の','no'],
    ['は','ha'],
    ['ひ','hi'],
    ['ふ','fu'],
    ['へ','he'],
    ['ほ','ho'],
    ['ま','ma'],
    ['み','mi'],
    ['む','mu'],
    ['め','me'],
    ['も','mo'],
    ['や','ya'],
    ['ゆ','yu'],
    ['よ','yo'],
    ['ら','ra'],
    ['り','ri'],
    ['る','ru'],
    ['れ','re'],
    ['ろ','ro'],
    ['わ','wa'],
    ['を','wo'],
    ['ん','n']],
  dakuon: [['が','ga'],
    ['ぎ','gi'],
    ['ぐ','gu'],
    ['げ','ge'],
    ['ご','go'],
    ['ざ','za'],
    ['じ','ji'],
    ['ず','zu'],
    ['ぜ','ze'],
    ['ぞ','zo'],
    ['だ','da'],
    ['ぢ','ji'],
    ['づ','zu'],
    ['で','de'],
    ['ど','do'],
    ['ば','ba'],
    ['び','bi'],
    ['ぶ','bu'],
    ['べ','be'],
    ['ぼ','bo'],
    ['ぱ','pa'],
    ['ぴ','pi'],
    ['ぷ','pu'],
    ['ぺ','pe'],
    ['ぽ','po']],
  combo: [['きゃ','kya'],
    ['きゅ','kyu'],
    ['きょ','kyo'],
    ['しゃ','sha'],
    ['しゅ','shu'],
    ['しょ','sho'],
    ['ちゃ','cha'],
    ['ちゅ','chu'],
    ['ちょ','cho'],
    ['にゃ','nya'],
    ['にゅ','nyu'],
    ['にょ','nyo'],
    ['ひゃ','hya'],
    ['ひゅ','hyu'],
    ['ひょ','hyo'],
    ['みゃ','mya'],
    ['みゅ','myu'],
    ['みょ','myo'],
    ['りゃ','rya'],
    ['りゅ','ryu'],
    ['りょ','ryo'],
    ['ぎゃ','gya'],
    ['ぎゅ','gyu'],
    ['ぎょ','gyo'],
    ['じゃ','ja'],
    ['じゅ','ju'],
    ['じょ','jo'],
    ['びゃ','bya'],
    ['びゅ','byu'],
    ['びょ','byo'],
    ['ぴゃ','pya'],
    ['ぴゅ','pyu'],
    ['ぴょ','pyo']],
  extended: [['うぃ','wi'],
    ['うぇ','we'],
    ['うぉ','wo'],
    ['すぃ','swi'],
    ['ずぃ','zwi'],
    ['てぃ','ti'],
    ['でぃ','di'],
    ['とぅ','tu'],
    ['どぅ','du'],
    ['ふぁ','fa'],
    ['ふぃ','fi'],
    ['ふぇ','fe'],
    ['ふぉ','fo'],
    ['ふゅ','fyu'],
    ['いぇ','ye'],
    ['しぇ','she'],
    ['じぇ','je'],
    ['ちぇ','che'],
    ['つぁ','tsa'],
    ['つぃ','tsi'],
    ['つぇ','tse'],
    ['つぉ','tso'],
    ['ぢゃ','dja'],
    ['ぢゅ','dju'],
    ['ぢょ','djo'],
    ['ゔぁ','va'],
    ['ゔぃ','vi'],
    ['ゔぇ','ve'],
    ['ゔぉ','vo'],
    ['ゔゅ','vyu']]
};
const katakana = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const aliases = {
  'し': ['shi', 'si'], 'ち': ['chi', 'ti'], 'つ': ['tsu', 'tu'], 'ふ': ['fu', 'hu'],
  'じ': ['ji', 'zi'], 'ぢ': ['ji', 'di', 'zi'], 'づ': ['zu', 'du'], 'を': ['wo', 'o'],
  'ん': ['n', 'nn'], 'しゃ': ['sha', 'sya'], 'しゅ': ['shu', 'syu'], 'しょ': ['sho', 'syo'],
  'ちゃ': ['cha', 'tya'], 'ちゅ': ['chu', 'tyu'], 'ちょ': ['cho', 'tyo'],
  'じゃ': ['ja', 'jya', 'zya'], 'じゅ': ['ju', 'jyu', 'zyu'], 'じょ': ['jo', 'jyo', 'zyo'],
  'ぢゃ': ['dja', 'dya', 'ja'], 'ぢゅ': ['dju', 'dyu', 'ju'], 'ぢょ': ['djo', 'dyo', 'jo']
};
const acceptedAnswers = item => aliases[item.kana] || [item.romaji];
const all = Object.entries(groups).flatMap(([category, items]) => items.map(([kana, romaji]) => ({kana, romaji, category}))).flat();
const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || {stats:{}, attempts:0, correct:0, streak:0, best:0, history:[]};
state.history = state.history || [];
let script = 'both', currentScript = 'hiragana', current, locked = false;
let quizTimer;
let statsSort = 'best';
const $ = id => document.getElementById(id);
const fontOptions = [
  ['Shippori Mincho', "'Shippori Mincho',serif"],
  ['Noto Serif JP', "'Noto Serif JP',serif"],
  ['Klee One', "'Klee One',cursive"],
  ['Noto Sans JP', "'Noto Sans JP',sans-serif"],
  ['Zen Maru Gothic', "'Zen Maru Gothic',sans-serif"],
  ['Random', null]
];
const kanaCharacters = [...new Set(all.map(({kana}) => kana + katakana(kana)).join(''))].join('');
// Request the web font subsets used by both scripts before the user switches fonts.
const preloadedFonts = fontOptions.slice(0, -1).map(([name]) =>
  document.fonts.load(`16px "${name}"`, kanaCharacters).catch(() => [])
);
let fontRequest = 0;
const settingsDialog = $('settings-dialog');
const speedControl = $('answer-speed');
const savedSettings = readSettings();
let fontIndex = Math.max(0, fontOptions.findIndex(([name]) => name === savedSettings.font));
if (Array.from(speedControl.options).some(option => option.value === savedSettings.answerSpeed)) {
  speedControl.value = savedSettings.answerSpeed;
}

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch (error) {
    return {};
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    answerSpeed: speedControl.value,
    font: fontOptions[fontIndex][0]
  }));
}

function updateFontButton() {
  const name = fontOptions[fontIndex][0];
  $('fontSwitch').setAttribute('aria-label', `Change kana font; current font: ${name}`);
  $('fontSwitch').querySelector('span').textContent = name;
}

async function applyFont() {
  const request = ++fontRequest;
  const isRandom = fontOptions[fontIndex][1] === null;
  const index = isRandom ? Math.floor(Math.random() * preloadedFonts.length) : fontIndex;
  await preloadedFonts[index];
  if (request !== fontRequest) return;

  const font = fontOptions[index][1];
  if (isRandom) {
    $('kana').style.fontFamily = font;
    return;
  }

  document.documentElement.style.setProperty('--kana-font', font);
  $('kana').style.fontFamily = '';
}

function save(){localStorage.setItem(STORAGE_KEY, JSON.stringify(state));}
function select(){const weighted=all.flatMap(x=>{const s=state.stats[x.romaji]||{correct:0,total:0};
const acc=s.total?s.correct/s.total:0;
return Array(Math.max(1, Math.round(1+(1-acc)*5))).fill(x)});
return weighted[Math.floor(Math.random()*weighted.length)];}
function nextQuestion() {
  clearTimeout(quizTimer);
  locked = false;
  current = select();
  currentScript = script === 'both' ? (Math.random() < 0.5 ? 'hiragana' : 'katakana') : script;
  $('kana').textContent = currentScript === 'katakana' ? katakana(current.kana) : current.kana;
  if (fontOptions[fontIndex][1] === null) applyFont();
  $('category').textContent = current.category.toUpperCase();
  $('progress').textContent = `QUESTION ${String(state.attempts + 1).padStart(2, '0')}`;
  $('answer').value = '';
  $('answer').disabled = false;
  $('feedback').textContent = '';
  $('feedback').className = 'feedback';
  $('next').hidden = true;
  $('answer').focus();
}

function check() {
  if (locked || settingsDialog.open) return;
  clearTimeout(quizTimer);

  const answer = $('answer').value.trim().toLowerCase();
  if (!answer) return;

  if (!acceptedAnswers(current).includes(answer)) {
    // Base the delay on the guess so it gives no clue about the expected answer.
    const delay = [1000, 500, 250][Math.min(answer.length, 3) - 1];
    quizTimer = setTimeout(incorrect, delay * Number(speedControl.value));
    return;
  }

  locked = true;
  const stats = state.stats[current.romaji] || {correct: 0, total: 0};
  stats.correct++;
  stats.total++;
  state.stats[current.romaji] = stats;
  state.attempts++;
  state.correct++;
  state.streak++;
  state.best = Math.max(state.best, state.streak);
  save();
  $('feedback').textContent = 'Correct — nice recall.';
  $('feedback').className = 'feedback correct';
  $('answer').disabled = true;
  renderStats();
  quizTimer = setTimeout(nextQuestion, 650);
}

function incorrect(){if(locked||!$('answer').value.trim())return;
locked=true;
const s=state.stats[current.romaji]||{correct:0,total:0};
s.total++;
state.stats[current.romaji]=s;
state.attempts++;
state.streak=0;
state.history.unshift({kana:current.kana,script:currentScript,answer:$('answer').value.trim().toLowerCase(),expected:current.romaji,time:Date.now()});
state.history=state.history.slice(0,12);
save();
$('feedback').innerHTML=`Not quite. The answer is <strong>${current.romaji}</strong>`;
$('feedback').className='feedback incorrect';
$('answer').disabled=true;
$('next').hidden=false;
renderStats();}
function renderStats(){const pct=state.attempts?Math.round(state.correct/state.attempts*100):0;
$('accuracy').textContent=state.attempts?`${pct}%`:'—';
$('streak').textContent=state.streak;
$('best').textContent=state.best;
$('attemptsLabel').textContent=`${state.attempts} ${state.attempts===1?'attempt':'attempts'}`;
$('history').innerHTML=state.history.length?state.history.map(x=>
  `<div class="history-item"><span class="history-symbol">${(x.script||'hiragana')==='katakana'?katakana(x.kana):x.kana}</span><span class="history-answers"><span class="history-answer">${x.answer}</span> <span class="history-expected">(${x.expected})</span></span><span class="history-time">${new Date(x.time).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</span></div>`
).join(''):'<p class="empty-state">Your mistakes will appear here.</p>';
const counts={strong:0,learning:0,'needs-work':0,new:0};
const symbols=all.map((item,index)=>{
  const stats=state.stats[item.romaji]||{correct:0,total:0};
  const accuracy=stats.total?Math.round(stats.correct/stats.total*100):null;
  const level=accuracy===null?'new':accuracy>=90?'strong':accuracy>=50?'learning':'needs-work';
  counts[level]++;
  return {item,index,accuracy,level};
});
symbols.sort((a,b)=>{
  if(a.accuracy===null)return b.accuracy===null?a.index-b.index:1;
  if(b.accuracy===null)return -1;
  const difference=statsSort==='best'?b.accuracy-a.accuracy:a.accuracy-b.accuracy;
  return difference||a.index-b.index;
});
$('symbolStats').innerHTML=symbols.map(({item,accuracy,level})=>
  `<div class="symbol-row"><span class="symbol-kana">${script==='katakana'?katakana(item.kana):item.kana}</span><span class="symbol-romaji">${item.romaji}</span><span class="symbol-bar ${level}"><i style="width:${accuracy||0}%"></i></span><span class="symbol-pct">${accuracy===null?'—':accuracy+'%'}</span></div>`
).join('');
Object.entries(counts).forEach(([level,count])=>{const segment=$('symbolBreakdown').querySelector(`.${level}`);
segment.hidden=count===0;
segment.style.flexGrow=count;});
$('strongCount').textContent=counts.strong;
$('learningCount').textContent=counts.learning;
$('needsWorkCount').textContent=counts['needs-work'];
$('newCount').textContent=counts.new;
$('symbolBreakdown').setAttribute('aria-label',`Symbol breakdown: ${counts.strong} strong recall, ${counts.learning} still learning, ${counts['needs-work']} need work, ${counts.new} new`);}
document.querySelectorAll('[data-script]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-script]').forEach(x=>x.classList.remove('active'));
b.classList.add('active');
script=b.dataset.script;
renderStats();
nextQuestion();});
$('fontSwitch').onclick = () => {
  fontIndex = (fontIndex + 1) % fontOptions.length;
  applyFont();
  updateFontButton();
  saveSettings();
};
$('settings-button').onclick = () => {
  if (!locked) clearTimeout(quizTimer);
  settingsDialog.showModal();
};
speedControl.addEventListener('change', saveSettings);
settingsDialog.addEventListener('close', check);
$('reset-progress').onclick = () => {
  if (confirm('Reset all local progress?')) {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  }
};
$('statsSort').onclick=()=>{
  statsSort=statsSort==='best'?'worst':'best';
  const current=statsSort==='best'?'Best first':'Worst first';
  const next=statsSort==='best'?'Worst first':'Best first';
  $('statsSort').textContent=`${current} ↕`;
  $('statsSort').setAttribute('aria-label',`Sort full stats: ${current}; click to show ${next}`);
  renderStats();
};
$('answer').addEventListener('input',check);
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || settingsDialog.open || $('next').hidden) return;
  if (document.activeElement.matches('button, a')) return;
  e.preventDefault();
  nextQuestion();
});
$('next').onclick=nextQuestion;
if (fontOptions[fontIndex][1] !== null) applyFont();
updateFontButton();
renderStats();
nextQuestion();
