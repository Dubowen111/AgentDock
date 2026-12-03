import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { DEFAULT_UI_SIZES, RANGE_KEYS } from '../core/constants.js';
import { mergeUiSizes } from '../core/format.js';
import { layout, layoutHeight } from '../core/layout-metrics.js';
import { refitPoemCards, applyPoemFonts, syncPoemFontSelects } from '../workspace/welcome.js';
import { schedulePeekSync } from '../workspace/peek.js';
import { getMdOutlineWidth, setMdOutlineWidth } from '../files/tabs.js';
import { applyFavoritesRatio, assignFavoritesRatio, getFavoritesRatio } from '../browse/browse.js';
import { applyFontScale, applyLayoutVars, applyUiSizes, fillSizeInputs, saveLayout } from './layout.js';

let appearanceBuilt = false;

export function normalizeTheme(input) {
  const t = input && typeof input === 'object' ? input : {};
  const tokens = t.tokens && typeof t.tokens === 'object' ? t.tokens : {};
  const schemes = t.schemes && typeof t.schemes === 'object' ? t.schemes : {};
  const clean = {};
  for (const token of window.Theme.TOKENS) {
    const v = tokens[token.id];
    if (typeof v === 'string' && v.trim()) clean[token.id] = v.trim();
  }
  return {
    tokens: clean,
    schemes,
    active: typeof t.active === 'string' ? t.active : ''
  };
}

function cleanTokens(source) {
  const clean = {};
  for (const token of window.Theme.TOKENS) {
    const v = source && source[token.id];
    if (typeof v === 'string' && v.trim()) clean[token.id] = v.trim();
  }
  return clean;
}

function schemeBundle(value) {
  if (value && typeof value === 'object' && value.tokens && typeof value.tokens === 'object') {
    return {
      tokens: cleanTokens(value.tokens),
      fontScale: Number.isFinite(Number(value.fontScale)) ? Number(value.fontScale) : null,
      uiSizes: value.uiSizes && typeof value.uiSizes === 'object' ? value.uiSizes : null,
      poemFonts: value.poemFonts && typeof value.poemFonts === 'object' ? value.poemFonts : null
    };
  }
  return {
    tokens: cleanTokens(value),
    fontScale: null,
    uiSizes: null,
    poemFonts: null
  };
}

function captureAppearance() {
  return {
    tokens: window.Theme.capture(),
    fontScale: Math.round(state.fontScale * 100),
    uiSizes: Object.assign({}, state.uiSizes),
    poemFonts: Object.assign({}, state.poemFonts)
  };
}

function markAppearanceDirty() {
  els.appearanceStatus.textContent = '有未保存的修改';
  els.appearanceStatus.classList.add('dirty');
}

function markAppearanceSaved() {
  els.appearanceStatus.textContent = '已保存';
  els.appearanceStatus.classList.remove('dirty');
}

async function persistTheme() {
  await ipc.saveSettings({ theme: state.theme });
  markAppearanceSaved();
}

function fillAppearanceRow(row) {
  const token = row._token;
  const value = state.theme.tokens[token.id];
  const effective = value || token.def;
  const control = row._control;
  if (token.type === 'length' || token.type === 'deg') {
    control.value = value ? String(parseFloat(value)) : '';
  } else {
    control.value = value || '';
  }
  control.placeholder = token.def;
  if (token.type === 'color') {
    const pick = row.querySelector('.appearance-color-pick');
    pick.value = /^#[0-9a-f]{6}$/i.test(effective) ? effective : '#ffffff';
  }
}

function setAppearanceToken(id, value) {
  const v = value == null ? '' : String(value).trim();
  if (v) state.theme.tokens[id] = v;
  else delete state.theme.tokens[id];
  window.Theme.apply(state.theme.tokens);
  refitPoemCards();
  markAppearanceDirty();
}

function buildAppearanceRow(token) {
  const row = document.createElement('div');
  row.className = 'appearance-row';
  row.dataset.token = token.id;
  row.dataset.name = (token.group + ' ' + token.name + ' ' + token.id).toLowerCase();
  row._token = token;

  const label = document.createElement('span');
  label.className = 'appearance-label';
  label.textContent = token.name;
  row.appendChild(label);

  if (token.type === 'color') {
    const pick = document.createElement('input');
    pick.type = 'color';
    pick.className = 'appearance-color-pick';
    const text = document.createElement('input');
    text.type = 'text';
    text.className = 'appearance-input';
    text.spellcheck = false;
    pick.addEventListener('input', () => {
      text.value = pick.value;
      setAppearanceToken(token.id, pick.value);
    });
    text.addEventListener('input', () => {
      const v = text.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) pick.value = v;
      setAppearanceToken(token.id, v);
    });
    row.appendChild(pick);
    row.appendChild(text);
    row._control = text;
  } else if (token.type === 'length' || token.type === 'deg') {
    const suffix = token.unit || 'px';
    const num = document.createElement('input');
    num.type = 'number';
    num.step = '0.5';
    num.className = 'appearance-input';
    const unit = document.createElement('span');
    unit.className = 'appearance-unit';
    unit.textContent = suffix;
    num.addEventListener('input', () => {
      setAppearanceToken(token.id, num.value === '' ? '' : num.value + suffix);
    });
    row.appendChild(num);
    row.appendChild(unit);
    row._control = num;
  } else {
    const text = document.createElement('input');
    text.type = 'text';
    text.className = 'appearance-input appearance-input-wide';
    text.spellcheck = false;
    text.addEventListener('input', () => setAppearanceToken(token.id, text.value));
    row.appendChild(text);
    row._control = text;
  }

  const reset = document.createElement('button');
  reset.className = 'appearance-reset';
  reset.textContent = '↺';
  reset.title = '恢复默认';
  reset.addEventListener('click', () => {
    delete state.theme.tokens[token.id];
    window.Theme.apply(state.theme.tokens);
    fillAppearanceRow(row);
    refitPoemCards();
    markAppearanceDirty();
  });
  row.appendChild(reset);
  return row;
}

export function ensureAppearanceBuilt() {
  if (appearanceBuilt) return;
  appearanceBuilt = true;
  for (const head of els.appearanceList.querySelectorAll('.appearance-group-title')) {
    head.parentElement.classList.add('collapsed');
    head.addEventListener('click', () => head.parentElement.classList.toggle('collapsed'));
  }
  for (const title of els.appearanceList.querySelectorAll('.appearance-body .size-group-title')) {
    const groupEl = title.parentElement;
    groupEl.classList.add('collapsed');
    title.addEventListener('click', () => groupEl.classList.toggle('collapsed'));
  }
  for (const row of els.appearanceList.querySelectorAll('.size-row')) {
    const section = row.closest('.appearance-group');
    const group = section ? section.dataset.group || '' : '';
    const sub = row.closest('.size-group');
    const subTitle = sub && sub.querySelector('.size-group-title') ? sub.querySelector('.size-group-title').textContent : '';
    const label = row.querySelector('.size-label') ? row.querySelector('.size-label').textContent : '';
    const ids = Array.from(row.querySelectorAll('input, select')).map((el) => el.id).join(' ');
    row.dataset.name = (group + ' ' + subTitle + ' ' + label + ' ' + ids).toLowerCase();
  }
  const byGroup = new Map();
  for (const token of window.Theme.TOKENS) {
    if (!byGroup.has(token.group)) byGroup.set(token.group, []);
    byGroup.get(token.group).push(token);
  }
  for (const [group, tokens] of byGroup) {
    const container = els.appearanceList.querySelector('[data-tokens="' + group + '"]');
    if (!container) continue;
    let subName = null;
    let subEl = null;
    for (const token of tokens) {
      const name = token.sub || '';
      if (name !== subName) {
        subName = name;
        subEl = null;
        if (name) {
          const title = document.createElement('div');
          title.className = 'appearance-sub-title collapsed';
          title.textContent = name;
          title.addEventListener('click', () => title.classList.toggle('collapsed'));
          container.appendChild(title);
          subEl = document.createElement('div');
          subEl.className = 'appearance-sub';
          container.appendChild(subEl);
        }
      }
      (subEl || container).appendChild(buildAppearanceRow(token));
    }
  }
}

export function renderAppearanceValues() {
  if (!appearanceBuilt) return;
  for (const row of els.appearanceList.querySelectorAll('.appearance-row')) {
    fillAppearanceRow(row);
  }
}

export function renderAppearanceSchemes() {
  const select = els.appearanceScheme;
  select.innerHTML = '';
  const none = document.createElement('option');
  none.value = '';
  none.textContent = '（未使用方案）';
  select.appendChild(none);
  for (const name of Object.keys(state.theme.schemes)) {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  }
  select.value = state.theme.active || '';
  els.appearanceSchemeName.value = state.theme.active || '';
}

export function filterAppearance() {
  const query = els.appearanceSearch.value.trim().toLowerCase();
  for (const section of els.appearanceList.querySelectorAll('.appearance-group')) {
    for (const row of section.querySelectorAll('.appearance-row, .size-row')) {
      row.classList.toggle('hidden', !!query && !row.dataset.name.includes(query));
    }
    for (const block of section.querySelectorAll('.appearance-sub, .size-group')) {
      const visible = !!block.querySelector('.appearance-row:not(.hidden), .size-row:not(.hidden)');
      block.classList.toggle('hidden', !visible);
      block.classList.toggle('search-open', !!query && visible);
    }
    for (const title of section.querySelectorAll('.appearance-sub-title')) {
      const next = title.nextElementSibling;
      const visible = !!next && !next.classList.contains('hidden');
      title.classList.toggle('hidden', !!next && next.classList.contains('hidden'));
      title.classList.toggle('search-open', !!query && visible);
    }
    const any = !!section.querySelector('.appearance-row:not(.hidden), .size-row:not(.hidden)');
    section.classList.toggle('hidden', !any);
    section.classList.toggle('search-open', !!query && any);
  }
}

export function normalizePoemFonts(input) {
  const f = input && typeof input === 'object' ? input : {};
  return {
    tag: typeof f.tag === 'string' ? f.tag : '',
    quote: typeof f.quote === 'string' ? f.quote : '',
    title: typeof f.title === 'string' ? f.title : ''
  };
}

function applySchemeBundle(bundle) {
  state.theme.tokens = Object.assign({}, bundle.tokens);
  window.Theme.apply(state.theme.tokens);
  if (bundle.fontScale != null) applyFontScale(bundle.fontScale);
  if (bundle.uiSizes) applyUiSizes(mergeUiSizes(bundle.uiSizes));
  if (bundle.poemFonts) {
    state.poemFonts = normalizePoemFonts(bundle.poemFonts);
    applyPoemFonts();
    syncPoemFontSelects();
  }
  if (appearanceBuilt) fillSizeInputs();
  refitPoemCards();
}

async function persistAppearanceBundle() {
  await ipc.saveSettings({
    fontScale: Math.round(state.fontScale * 100),
    uiSizes: state.uiSizes,
    poemFonts: state.poemFonts
  });
}

export async function saveAppearanceScheme() {
  const name = els.appearanceSchemeName.value.trim();
  if (!name) {
    showToast('请先输入方案名称');
    return;
  }
  if (state.theme.schemes[name] && !window.confirm('方案「' + name + '」已存在，覆盖吗？')) return;
  state.theme.schemes[name] = captureAppearance();
  state.theme.active = name;
  await persistTheme();
  renderAppearanceSchemes();
  showToast('方案已保存：' + name);
}

export async function switchAppearanceScheme() {
  const name = els.appearanceScheme.value;
  state.theme.active = name;
  if (name && state.theme.schemes[name]) {
    const bundle = schemeBundle(state.theme.schemes[name]);
    applySchemeBundle(bundle);
    await persistAppearanceBundle();
  } else {
    state.theme.tokens = {};
    window.Theme.apply(state.theme.tokens);
    refitPoemCards();
  }
  renderAppearanceValues();
  renderAppearanceSchemes();
  await persistTheme();
  if (state.peek.open && state.peek.tab) schedulePeekSync(state.peek.tab, 0);
}

export async function deleteAppearanceScheme() {
  const name = state.theme.active;
  if (!name || !state.theme.schemes[name]) {
    showToast('当前没有选中方案');
    return;
  }
  if (!window.confirm('删除方案「' + name + '」？')) return;
  delete state.theme.schemes[name];
  state.theme.active = '';
  await persistTheme();
  renderAppearanceSchemes();
  showToast('方案已删除');
}

export function exportAppearanceScheme() {
  const name = state.theme.active || '外观方案';
  const payload = Object.assign({ version: 2, name }, captureAppearance());
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('已导出方案：' + name);
}

export function importAppearanceScheme() {
  els.appearanceImportFile.value = '';
  els.appearanceImportFile.click();
}

export async function onAppearanceImportFile() {
  const file = els.appearanceImportFile.files && els.appearanceImportFile.files[0];
  if (!file) return;
  const text = await file.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    showToast('导入失败：不是有效的 JSON 文件');
    return;
  }
  const bundle = schemeBundle(data);
  state.theme.active = '';
  applySchemeBundle(bundle);
  renderAppearanceValues();
  renderAppearanceSchemes();
  await persistTheme();
  await persistAppearanceBundle();
  showToast('已导入 ' + Object.keys(bundle.tokens).length + ' 项设置');
}

export async function resetAppearance() {
  if (!window.confirm('恢复默认外观？当前自定义将被清空，已保存的方案不受影响。')) return;
  state.theme.tokens = {};
  state.theme.active = '';
  window.Theme.clear();
  applyFontScale(100);
  applyUiSizes(DEFAULT_UI_SIZES);
  state.poemFonts = normalizePoemFonts(null);
  applyPoemFonts();
  syncPoemFontSelects();
  refitPoemCards();
  renderAppearanceValues();
  renderAppearanceSchemes();
  fillSizeInputs();
  await persistTheme();
  await persistAppearanceBundle();
  if (state.peek.open && state.peek.tab) schedulePeekSync(state.peek.tab, 0);
  showToast('已恢复默认外观');
}

export async function saveAppearance() {
  const scale = Number(els.fontScale.value);
  if (!Number.isFinite(scale) || scale < 70 || scale > 150) {
    showToast('整体字号缩放需在 70 到 150 之间');
    els.fontScale.focus();
    return;
  }
  const fields = [
    [els.uiHistLeft, '文件管理列宽'],
    [els.uiHistoryWidth, '全局历史列宽'],
    [els.uiCurrentHeight, '当前文件夹历史高度'],
    [els.uiInputHeight, '输入区高度'],
    [els.uiMdOutline, 'Markdown 大纲宽度'],
    [els.uiFavRatio, '收藏夹高度占比'],
    [els.uiColHead, '栏目标题高度'],
    [els.uiColResizer, '竖向拖动条宽度'],
    [els.uiRowResizer, '横向拖动条高度'],
    [els.uiScrollbar, '滚动条宽度'],
    [els.uiScrollbarRadius, '滚动条圆角'],
    [els.uiListPadLeft, '列表左侧留白'],
    [els.uiListPadRight, '文字与滚动条间距'],
    [els.uiListPadTop, '列表顶部留白'],
    [els.uiListPadBottom, '列表底部留白'],
    [els.uiCardPadX, '卡片左右内边距'],
    [els.uiCardPadY, '卡片上下内边距'],
    [els.uiCardGap, '卡片间距'],
    [els.uiIconGap, '图标与文字间距'],
    [els.uiSkillMenuW, '技能菜单宽度'],
    [els.uiSkillMenuH, '技能菜单高度'],
    [els.uiSkillDetailW, '技能详情宽度'],
    [els.uiSkillDetailH, '技能详情高度']
  ];
  const vals = [];
  for (const [input, label] of fields) {
    const n = Number(input.value);
    if (!Number.isFinite(n) || n <= 0) {
      showToast(label + ' 需填写大于 0 的数值');
      input.focus();
      return;
    }
    vals.push(n);
  }
  const pairs = {
    browseWidth: [els.rangeBrowseMin, els.rangeBrowseMax],
    historyWidth: [els.rangeHistoryMin, els.rangeHistoryMax],
    currentHeight: [els.rangeCurrentMin, els.rangeCurrentMax],
    compactWidth: [els.rangeCompactMin, els.rangeCompactMax]
  };
  const nextRanges = {};
  for (const key of RANGE_KEYS) {
    const a = Number(pairs[key][0].value);
    const b = Number(pairs[key][1].value);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0 || b < a) {
      showToast('拖拽范围需填写大于 0 的数值，且最大值不小于最小值');
      return;
    }
    nextRanges[key] = { min: Math.round(a), max: Math.round(b) };
  }
  const pw = Number(els.peekWidth.value);
  const ph = Number(els.peekHeight.value);
  if (els.peekWidth.value !== '' && (!Number.isFinite(pw) || pw < 240 || pw > 1200)) {
    showToast('预览窗宽度需在 240 到 1200 之间');
    return;
  }
  if (els.peekHeight.value !== '' && (!Number.isFinite(ph) || ph < 200 || ph > 1000)) {
    showToast('预览窗高度需在 200 到 1000 之间');
    return;
  }
  if (els.peekWidth.value !== '') state.peekWidth = Math.round(pw);
  if (els.peekHeight.value !== '') state.peekHeight = Math.round(ph);
  const [
    histLeft, historyWidth, currentHeight, inputHeight, outlineWidth, favPercent,
    colHead, colResizer, rowResizer, scrollbar, scrollbarRadius,
    listPadLeft, listPadRight, listPadTop, listPadBottom, cardPadX, cardPadY, cardGap, iconGap,
    skillMenuWidth, skillMenuHeight, skillDetailWidth, skillDetailHeight
  ] = vals;

  state.ranges = nextRanges;
  applyUiSizes({ colHead, colResizer, rowResizer, scrollbar, scrollbarRadius, listPadLeft, listPadRight, listPadTop, listPadBottom, cardPadX, cardPadY, cardGap, iconGap, skillMenuWidth, skillMenuHeight, skillDetailWidth, skillDetailHeight });

  layout.histLeft = histLeft;
  layout.chatLeft = histLeft + historyWidth;
  const H = layoutHeight();
  layout.histSplit = H - currentHeight;
  layout.chatSplit = H - inputHeight;
  applyLayoutVars();
  saveLayout();

  setMdOutlineWidth(Math.round(outlineWidth));

  assignFavoritesRatio(favPercent / 100);
  applyFavoritesRatio(true);

  applyFontScale(scale);
  state.theme.tokens = window.Theme.capture();
  const patch = { theme: state.theme, fontScale: Math.round(scale), uiSizes: state.uiSizes, layoutRanges: nextRanges, mdOutlineWidth: getMdOutlineWidth(), favRatio: getFavoritesRatio() };
  if (els.peekWidth.value !== '') patch.peekWidth = Math.round(pw);
  if (els.peekHeight.value !== '') patch.peekHeight = Math.round(ph);
  await ipc.saveSettings(patch);
  markAppearanceSaved();
  refitPoemCards();
  fillSizeInputs();
  if (state.peek.open && state.peek.tab) schedulePeekSync(state.peek.tab, 0);
  showToast('外观设置已保存');
}
