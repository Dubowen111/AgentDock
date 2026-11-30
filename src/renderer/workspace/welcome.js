import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { toChineseYear, modelIconSrc } from '../core/format.js';
import { BUILTIN_POEM_FONTS } from '../core/constants.js';
import { chatAtomMarkup } from '../chat/render.js';

export function buildWelcomePage(log) {
  const empty = document.createElement('div');
  empty.className = 'chat-empty welcome-page';
  const stage = document.createElement('div');
  stage.className = 'welcome-stage';
  const card = document.createElement('div');
  card.className = 'poem-card-vertical active';
  const poems = state.poems.length ? state.poems : [{ title: '新对话，输入内容开始', time: '', bg: '', context: '', quotes: [] }];
  const poem = poems[state.poemIndex % poems.length];
  if (poem.quotes && poem.quotes.length && poem.time) {
    const quotes = document.createElement('div');
    quotes.className = 'poem-quotes-col vertical-text';
    poem.quotes.forEach((q) => {
      const line = document.createElement('span');
      line.className = 'quote-text';
      line.textContent = q;
      quotes.appendChild(line);
    });
    const meta = document.createElement('div');
    meta.className = 'poem-meta-col';
    const timeWrapper = document.createElement('div');
    timeWrapper.className = 'time-wrapper';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = toChineseYear(poem.time) + ' · ' + poem.bg;
    const tooltip = document.createElement('div');
    tooltip.className = 'context-tooltip';
    tooltip.textContent = poem.context;
    timeWrapper.append(tag, tooltip);
    meta.appendChild(timeWrapper);
    const title = document.createElement('div');
    title.className = 'poem-title-col vertical-text';
    title.textContent = '《' + poem.title + '》';
    card.append(meta, quotes, title);
    stage.append(card);
    requestAnimationFrame(() => fitPoemCard(stage));
  } else {
    const icon = document.createElement('img');
    icon.src = modelIconSrc(state.activeModelName);
    icon.alt = '';
    const tipText = document.createElement('div');
    tipText.className = 'chat-empty-tip';
    tipText.textContent = poem.title;
    stage.append(icon, tipText);
  }
  empty.appendChild(stage);
  return empty;
}

export function buildGreetingPage() {
  const empty = document.createElement('div');
  empty.className = 'chat-empty welcome-page';
  const stage = document.createElement('div');
  stage.className = 'welcome-stage';
  const icon = document.createElement('div');
  icon.className = 'welcome-atom';
  icon.innerHTML = chatAtomMarkup();
  const title = document.createElement('div');
  title.className = 'welcome-model-title';
  title.textContent = '今天我能帮你什么？';
  stage.append(icon, title);
  empty.appendChild(stage);
  return empty;
}

export function fitPoemCard(stage) {
  const card = stage.querySelector('.poem-card-vertical.active');
  if (!card) return;
  const quotes = card.querySelector('.poem-quotes-col');
  if (!quotes) return;
  const base = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--poem-quote-size')) || 30;
  quotes.style.fontSize = base + 'px';
  quotes.style.letterSpacing = Math.round(base * 0.47) + 'px';
  const avail = stage.clientHeight - 60;
  const h = card.getBoundingClientRect().height;
  if (h > avail && h > 0) {
    const k = avail / h;
    quotes.style.fontSize = Math.max(14, Math.round(base * k)) + 'px';
    quotes.style.letterSpacing = Math.max(4, Math.round(base * 0.47 * k)) + 'px';
  }
}

function buildWelcomeCard(poem) {
  const card = document.createElement('div');
  card.className = 'poem-card-vertical active';
  const quotes = document.createElement('div');
  quotes.className = 'poem-quotes-col vertical-text';
  poem.quotes.forEach((q) => {
    const line = document.createElement('span');
    line.className = 'quote-text';
    line.textContent = q;
    quotes.appendChild(line);
  });
  const meta = document.createElement('div');
  meta.className = 'poem-meta-col';
  const timeWrapper = document.createElement('div');
  timeWrapper.className = 'time-wrapper';
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = toChineseYear(poem.time) + ' · ' + poem.bg;
  const tooltip = document.createElement('div');
  tooltip.className = 'context-tooltip';
  tooltip.textContent = poem.context;
  timeWrapper.append(tag, tooltip);
  meta.appendChild(timeWrapper);
  const title = document.createElement('div');
  title.className = 'poem-title-col vertical-text';
  title.textContent = '《' + poem.title + '》';
  card.append(meta, quotes, title);
  return card;
}

export function rotatePoem() {
  if (!state.poems.length) return;
  state.poemIndex = (state.poemIndex + 1) % state.poems.length;
  document.querySelectorAll('.welcome-stage .poem-card-vertical').forEach((card) => {
    const stage = card.closest('.welcome-stage');
    card.replaceWith(buildWelcomeCard(state.poems[state.poemIndex]));
    requestAnimationFrame(() => fitPoemCard(stage));
  });
}

export function refitPoemCards() {
  document.querySelectorAll('.welcome-stage').forEach((stage) => fitPoemCard(stage));
}

export function applyPoemFonts() {
  const f = state.poemFonts || {};
  const list = (name) => name ? '"' + name + '", "KaiTi", "STKaiti", serif' : '"KaiTi", "STKaiti", serif';
  const style = document.documentElement.style;
  style.setProperty('--poem-tag-font', list(f.tag));
  style.setProperty('--poem-quote-font', list(f.quote));
  style.setProperty('--poem-title-font', list(f.title));
}

export async function initPoemFontSelects() {
  const fonts = await ipc.listPoemFonts();
  const options = ['<option value="">默认（楷体）</option>']
    .concat(BUILTIN_POEM_FONTS.map(([v, label]) => '<option value="' + v + '">' + label + '</option>'))
    .concat((fonts || []).map((f) => '<option value="' + f + '">' + f + '</option>'));
  [els.poemFontTag, els.poemFontQuote, els.poemFontTitle].forEach((sel) => { sel.innerHTML = options.join(''); });
  syncPoemFontSelects();
}

export function syncPoemFontSelects() {
  if (!els.poemFontTag) return;
  els.poemFontTag.value = state.poemFonts.tag || '';
  els.poemFontQuote.value = state.poemFonts.quote || '';
  els.poemFontTitle.value = state.poemFonts.title || '';
}

export function bindPoemFontSelect(key) {
  const el = key === 'tag' ? els.poemFontTag : key === 'quote' ? els.poemFontQuote : els.poemFontTitle;
  el.addEventListener('change', async () => {
    state.poemFonts[key] = el.value;
    applyPoemFonts();
    await ipc.saveSettings({ poemFonts: state.poemFonts });
    showToast('欢迎页字体已保存');
  });
}
