import { ipc } from './src/renderer/core/ipc.js';
import { els } from './src/renderer/core/els.js';
import { state } from './src/renderer/core/state.js';
import { RANGE_KEYS, DEFAULT_UI_SIZES, CHAT_STAGES, BUILTIN_POEM_FONTS, MD_KEYS, BUILTIN_COMMANDS } from './src/renderer/core/constants.js';
import { mergeUiSizes, mergeRanges, modelIconSrc, baseName, toChineseYear, fmtSessionTime, pathKey, isDrive, folderDir, projectKeyOf, isImagePath, fileUrl, escapeHtml, clampWidth } from './src/renderer/core/format.js';
import { showToast } from './src/renderer/core/feedback.js';
import { layout, layoutView, layoutWidth, layoutHeight, minChatWidth, computeLayoutView } from './src/renderer/core/layout-metrics.js';
import { chatMd } from './src/renderer/chat/markdown.js';
import { chatScroll, chatAddNote, chatAddUser, chatAtomMarkup, chatProgressEnsure, chatStagePush, chatStageAddTool, chatStageUpdateToolDesc, chatSetStage, chatAddGroup, chatAddText, chatAddThinking, chatSetToolInput, chatAddToolCard, chatAttachToolResult, chatResultText, chatRenderHistory } from './src/renderer/chat/render.js';
import { peekTitleText, schedulePeekSync, openPeek, closePeek, schedulePeekClose } from './src/renderer/workspace/peek.js';
import { buildWelcomePage, buildGreetingPage, fitPoemCard, rotatePoem, refitPoemCards, applyPoemFonts, initPoemFontSelects, syncPoemFontSelects, bindPoemFontSelect } from './src/renderer/workspace/welcome.js';
import { activeTab, markDone, clearDone, updateWelcomeVisibility, createChatTab, activateTab, renderCurrentHistory, renderGlobalHistory, loadHistory } from './src/renderer/workspace/sessions.js';
import { getPromptText, setPromptText, insertPromptNode, insertPromptTextNode, makePromptThumb, insertText } from './src/renderer/prompt/input.js';
import { handlePaste, handleDrop } from './src/renderer/prompt/attach.js';
import { sendPrompt, sendChatText } from './src/renderer/chat/send.js';
import { hideQuickFolder, resetQuickDrag, dropQuickToTopEnd, renderQuickbar, loadQuickCommands } from './src/renderer/quick/quickbar.js';
import { renderQuickEditor, collectQuickRows, applyQuickFolderName, saveQuickEditor } from './src/renderer/quick/editor.js';
import { showContextMenu, hideContextMenu } from './src/renderer/ui/context-menu.js';
import { openFileTab, getMdOutlineWidth, setMdOutlineWidth } from './src/renderer/files/tabs.js';
import { refreshAllPanels, initFavoritesRatio, loadDrivesRoot, showImagePreview, openWith, renderFavorites, applyFavoritesRatio, getFavoritesRatio, assignFavoritesRatio } from './src/renderer/browse/browse.js';

function handleChatStream(tab, ev, hasParent) {
  if (!ev || hasParent) return;
  if (ev.type === 'message_start') {
    clearDone(tab);
    tab.blocks = new Map();
    if (!tab.group) tab.group = chatAddGroup(tab);
    return;
  }
  if (ev.type === 'content_block_start') {
    if (!tab.group) tab.group = chatAddGroup(tab);
    chatProgressEnsure(tab);
    const cb = ev.content_block || {};
    if (cb.type === 'text') {
      chatSetStage(tab, 'delivery');
      chatStagePush(tab, 'delivery', CHAT_STAGES.delivery.title + '：' + CHAT_STAGES.delivery.desc);
      tab.blocks.set(ev.index, { type: 'text', el: chatAddText(tab, tab.group), text: '' });
    } else if (cb.type === 'thinking') {
      chatSetStage(tab, 'thinking');
      chatStagePush(tab, 'thinking', CHAT_STAGES.thinking.title + '：' + CHAT_STAGES.thinking.desc);
      tab.blocks.set(ev.index, { type: 'thinking', el: chatAddThinking(tab, tab.group), text: '' });
    } else if (cb.type === 'tool_use') {
      chatSetStage(tab, 'tool');
      const entry = chatStageAddTool(tab, cb.name || 'tool');
      const card = chatAddToolCard(tab, entry.body, cb.name || 'tool', cb.id);
      tab.blocks.set(ev.index, { type: 'tool', card, entry, name: cb.name || 'tool', acc: '', initial: cb.input });
    } else {
      tab.blocks.set(ev.index, { type: 'other' });
    }
    return;
  }
  if (ev.type === 'content_block_delta') {
    const blk = tab.blocks.get(ev.index);
    if (!blk) return;
    const d = ev.delta || {};
    if (d.type === 'text_delta' && blk.type === 'text') {
      blk.text += d.text || '';
      blk.el.textContent = blk.text;
      schedulePeekSync(tab, 400);
      chatScroll(tab);
    } else if (d.type === 'thinking_delta' && blk.type === 'thinking') {
      blk.text += d.thinking || '';
      if (blk.text) blk.el.textContent = blk.text;
      chatScroll(tab);
    } else if (d.type === 'input_json_delta' && blk.type === 'tool') {
      blk.acc += d.partial_json || '';
    }
    return;
  }
  if (ev.type === 'content_block_stop') {
    const blk = tab.blocks.get(ev.index);
    if (!blk) return;
    if (blk.type === 'text') {
      blk.el.innerHTML = chatMd(blk.text);
      schedulePeekSync(tab, 60);
    } else if (blk.type === 'thinking') {
      if (!blk.text.trim()) blk.el.remove();
      else blk.el.textContent = blk.text;
    } else if (blk.type === 'tool') {
      const src = blk.acc.trim() ? blk.acc : blk.initial;
      if (src) chatSetToolInput(blk.card, src);
      else chatSetToolInput(blk.card, '{}');
      chatStageUpdateToolDesc(blk.entry, blk.name, src || '');
    }
    chatScroll(tab);
    return;
  }
  if (ev.type === 'message_stop') chatScroll(tab);
}

function handleChatMsg(tab, msg) {
  if (!msg) return;
  if (msg.type === 'system') {
    if (msg.subtype === 'init' && msg.session_id) tab.sessionId = msg.session_id;
    return;
  }
  if (msg.type === 'stream_event') {
    handleChatStream(tab, msg.event, msg.parent_tool_use_id);
    return;
  }
  if (msg.type === 'user') {
    if (msg.parent_tool_use_id) return;
    const c = msg.message && msg.message.content;
    if (!Array.isArray(c)) return;
    let gotTool = false;
    for (const b of c) {
      if (b.type !== 'tool_result') continue;
      const card = tab.toolCards.get(b.tool_use_id);
      if (card) chatAttachToolResult(card, chatResultText(b.content), !!b.is_error);
      gotTool = true;
    }
    if (gotTool) {
      chatSetStage(tab, 'verify');
      chatStagePush(tab, 'verify', CHAT_STAGES.verify.title + '：' + CHAT_STAGES.verify.desc);
    }
    chatScroll(tab);
    return;
  }
  if (msg.type === 'result') {
    const wasBusy = tab.busy;
    tab.busy = false;
    if (msg.interrupted || tab.interrupting) {
      tab.interrupting = false;
      chatSetStage(tab, 'interrupted');
      chatAddNote(tab, '已中断');
    } else if (msg.is_error) {
      chatSetStage(tab, 'error');
      chatAddNote(tab, '执行出错：' + String(msg.result || msg.subtype || '未知错误').slice(0, 200));
    } else {
      chatSetStage(tab, 'done');
      chatStagePush(tab, 'done', CHAT_STAGES.done.title + '：' + CHAT_STAGES.done.desc);
      if (wasBusy && msg.usage && typeof msg.usage === 'object') {
        const u = msg.usage;
        const total = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
        chatAddNote(tab, (total / 1000000).toFixed(4) + 'M tokens');
      }
    }
    tab.group = null;
    tab.blocks.clear();
    tab.toolCards.clear();
    markDone(tab);
    chatScroll(tab);
  }
}

ipc.onChatEvent((ev) => {
  if (!ev) return;
  const tab = state.tabs.find((t) => t.clientId === ev.id && t.kind === 'chat');
  if (!tab) return;
  if (ev.kind === 'msg') handleChatMsg(tab, ev.data);
  else if (ev.kind === 'stderr') {
    const text = String(ev.text || '').trim();
    if (!text) return;
    tab.stderrText = (tab.stderrText || '') + text;
    const full = 'claude 报错：' + tab.stderrText.trim().slice(-800);
    if (tab.stderrNote) tab.stderrNote.textContent = full;
    else {
      tab.stderrNote = document.createElement('div');
      tab.stderrNote.className = 'chat-note';
      tab.stderrNote.textContent = full;
      tab.log.appendChild(tab.stderrNote);
    }
    chatScroll(tab);
  }
  else if (ev.kind === 'exit') {
    if (tab.busy && !ev.silent) chatAddNote(tab, '会话进程已退出（code ' + ev.code + '）');
    tab.interrupting = false;
    chatSetStage(tab, 'interrupted');
    markDone(tab);
  } else if (ev.kind === 'interrupted') {
    tab.interrupting = false;
    tab.busy = false;
    markDone(tab);
    chatSetStage(tab, 'interrupted');
    chatAddNote(tab, ev.killed ? '已强制停止' : '已中断');
  } else if (ev.kind === 'error') {
    chatSetStage(tab, 'error');
    chatAddNote(tab, '错误：' + ev.message);
  }
});

let appearanceBuilt = false;

function normalizeTheme(input) {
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

function ensureAppearanceBuilt() {
  if (appearanceBuilt) return;
  appearanceBuilt = true;
  for (const head of els.appearanceList.querySelectorAll('.appearance-group-title')) {
    head.addEventListener('click', () => head.parentElement.classList.toggle('collapsed'));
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
          title.className = 'appearance-sub-title';
          title.textContent = name;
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

function renderAppearanceValues() {
  if (!appearanceBuilt) return;
  for (const row of els.appearanceList.querySelectorAll('.appearance-row')) {
    fillAppearanceRow(row);
  }
}

function renderAppearanceSchemes() {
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

function filterAppearance() {
  const query = els.appearanceSearch.value.trim().toLowerCase();
  for (const section of els.appearanceList.querySelectorAll('.appearance-group')) {
    for (const row of section.querySelectorAll('.appearance-row, .size-row')) {
      row.classList.toggle('hidden', !!query && !row.dataset.name.includes(query));
    }
    for (const block of section.querySelectorAll('.appearance-sub, .size-group')) {
      block.classList.toggle('hidden', !block.querySelector('.appearance-row:not(.hidden), .size-row:not(.hidden)'));
    }
    for (const title of section.querySelectorAll('.appearance-sub-title')) {
      const next = title.nextElementSibling;
      title.classList.toggle('hidden', !!next && next.classList.contains('hidden'));
    }
    const any = !!section.querySelector('.appearance-row:not(.hidden), .size-row:not(.hidden)');
    section.classList.toggle('hidden', !any);
  }
}

function normalizePoemFonts(input) {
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

async function saveAppearanceScheme() {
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

async function switchAppearanceScheme() {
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

async function deleteAppearanceScheme() {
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

function exportAppearanceScheme() {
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

function importAppearanceScheme() {
  els.appearanceImportFile.value = '';
  els.appearanceImportFile.click();
}

async function onAppearanceImportFile() {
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

async function resetAppearance() {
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

async function saveAppearance() {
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

function switchSettingsTab(tab) {
  for (const btn of els.settingsTabs.querySelectorAll('.settings-tab')) {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  }
  document.getElementById('settings-model').classList.toggle('hidden', tab !== 'model');
  document.getElementById('settings-quick').classList.toggle('hidden', tab !== 'quick');
  els.settingsPerf.classList.toggle('hidden', tab !== 'perf');
  els.settingsAppearance.classList.toggle('hidden', tab !== 'appearance');
  els.settingsPath.classList.toggle('hidden', tab !== 'path');
  if (tab === 'quick') {
    els.quickFolderName.value = state.quickFolderName;
    renderQuickEditor(state.quick || []);
  }
  if (tab === 'perf') els.lowMemory.checked = state.lowMemory;
  if (tab === 'appearance') {
    ensureAppearanceBuilt();
    renderAppearanceValues();
    renderAppearanceSchemes();
    fillSizeInputs();
    els.appearanceSearch.value = '';
    filterAppearance();
  }
  if (tab === 'path') els.shotDir.value = state.shotDir || '';
}

function fillSizeInputs() {
  const H = layoutHeight();
  const view = computeLayoutView();
  const s = state.uiSizes;
  els.fontScale.value = Math.round(state.fontScale * 100);
  els.peekWidth.value = state.peekWidth ? Math.round(state.peekWidth) : '';
  els.peekHeight.value = state.peekHeight ? Math.round(state.peekHeight) : '';
  els.uiHistLeft.value = Math.round(view.histLeft);
  els.uiHistoryWidth.value = Math.round(view.chatLeft - view.histLeft);
  els.uiCurrentHeight.value = Math.round(H - view.histSplit);
  els.uiInputHeight.value = Math.round(H - view.chatSplit);
  els.uiMdOutline.value = Math.round(getMdOutlineWidth());
  els.uiFavRatio.value = Math.round(getFavoritesRatio() * 100);
  els.uiColHead.value = s.colHead;
  els.uiColResizer.value = s.colResizer;
  els.uiRowResizer.value = s.rowResizer;
  els.uiScrollbar.value = s.scrollbar;
  els.uiScrollbarRadius.value = s.scrollbarRadius;
  els.uiListPadLeft.value = s.listPadLeft;
  els.uiListPadRight.value = s.listPadRight;
  els.uiListPadTop.value = s.listPadTop;
  els.uiListPadBottom.value = s.listPadBottom;
  els.uiCardPadX.value = s.cardPadX;
  els.uiCardPadY.value = s.cardPadY;
  els.uiCardGap.value = s.cardGap;
  els.uiIconGap.value = s.iconGap;
  els.uiSkillMenuW.value = s.skillMenuWidth;
  els.uiSkillMenuH.value = s.skillMenuHeight;
  els.uiSkillDetailW.value = s.skillDetailWidth;
  els.uiSkillDetailH.value = s.skillDetailHeight;
  els.rangeBrowseMin.value = state.ranges.browseWidth.min;
  els.rangeBrowseMax.value = state.ranges.browseWidth.max;
  els.rangeHistoryMin.value = state.ranges.historyWidth.min;
  els.rangeHistoryMax.value = state.ranges.historyWidth.max;
  els.rangeCurrentMin.value = state.ranges.currentHeight.min;
  els.rangeCurrentMax.value = state.ranges.currentHeight.max;
  els.rangeCompactMin.value = state.ranges.compactWidth.min;
  els.rangeCompactMax.value = state.ranges.compactWidth.max;
}

function applyUiSizes(sizes) {
  const s = Object.assign({}, DEFAULT_UI_SIZES, sizes || {});
  state.uiSizes = s;
  const style = document.documentElement.style;
  style.setProperty('--ui-col-resizer', s.colResizer + 'px');
  style.setProperty('--ui-row-resizer', s.rowResizer + 'px');
  style.setProperty('--ui-scrollbar', s.scrollbar + 'px');
  style.setProperty('--ui-scrollbar-radius', s.scrollbarRadius + 'px');
  style.setProperty('--ui-list-pad-left', s.listPadLeft + 'px');
  style.setProperty('--ui-list-pad-right', s.listPadRight + 'px');
  style.setProperty('--ui-list-pad-top', s.listPadTop + 'px');
  style.setProperty('--ui-list-pad-bottom', s.listPadBottom + 'px');
  style.setProperty('--ui-card-pad-x', s.cardPadX + 'px');
  style.setProperty('--ui-card-pad-y', s.cardPadY + 'px');
  style.setProperty('--ui-card-gap', s.cardGap + 'px');
  style.setProperty('--ui-icon-gap', s.iconGap + 'px');
  style.setProperty('--ui-col-head', s.colHead + 'px');
  style.setProperty('--ui-skill-menu-w', s.skillMenuWidth + 'px');
  style.setProperty('--ui-skill-menu-h', s.skillMenuHeight + 'px');
  style.setProperty('--ui-skill-detail-w', s.skillDetailWidth + 'px');
  style.setProperty('--ui-skill-detail-h', s.skillDetailHeight + 'px');
}

function applyFontScale(percent) {
  const n = Number(percent);
  const scale = Number.isFinite(n) && n > 0 ? Math.max(0.5, Math.min(2, n / 100)) : 1;
  state.fontScale = scale;
  document.documentElement.style.setProperty('--font-scale', String(scale));
}

function applyRangesToLayout() {
  if (!layout.ready) return;
  const view = computeLayoutView();
  const browse = state.ranges.browseWidth;
  const history = state.ranges.historyWidth;
  const current = state.ranges.currentHeight;
  const H = layoutHeight();
  layout.histLeft = clampWidth(view.histLeft, browse.min, browse.max);
  const strip = clampWidth(view.chatLeft - view.histLeft, history.min, history.max);
  layout.chatLeft = layout.histLeft + strip;
  const h3 = clampWidth(H - view.histSplit, current.min, current.max);
  layout.histSplit = H - h3;
  layout.chatSplit = view.chatSplit;
  applyLayoutVars();
}

function applyCompact() {
  document.body.classList.toggle('collapsed', state.collapsed);
  els.collapseBtn.title = state.collapsed
    ? '展开窗口'
    : '收纳到屏幕' + (state.compactSide === 'left' ? '左侧' : '右侧');
  els.collapseBtn.setAttribute('aria-label', els.collapseBtn.title);
  els.collapseBtn.classList.toggle('side-left', state.compactSide === 'left' && !state.collapsed);
}

function applyMaximized(maximized) {
  document.body.classList.toggle('maximized', !!maximized);
  els.winMax.title = maximized ? '还原' : '全屏';
  els.winMax.setAttribute('aria-label', els.winMax.title);
}

function showSettings() {
  els.settingsModal.classList.remove('hidden');
  switchSettingsTab('model');
  loadModels();
}

function hideSettings() {
  els.settingsModal.classList.add('hidden');
}

async function refreshModelChip() {
  const data = await ipc.listModels();
  const active = data.models.find((m) => m.active);
  state.activeModelName = active ? active.name : '';
  els.modelChipName.textContent = active ? active.name : '未设置模型';
  els.modelChip.title = active ? '当前模型：' + active.name + '（点击切换）' : '未找到模型设置文件';
  const emptyIcon = modelIconSrc(state.activeModelName);
  for (const t of state.tabs) {
    if (t.kind !== 'chat') continue;
    const img = t.log.querySelector('.chat-empty img');
    if (img) img.src = emptyIcon;
  }
  refreshModelDefaults();
}

async function refreshModelDefaults() {
  const d = await ipc.modelDefaults();
  if (!d) return;
  els.defaultModelSelect.innerHTML = '';
  if (!d.subagentModel || !d.options.includes(d.subagentModel)) {
    els.defaultModelSelect.appendChild(new Option(d.subagentModel || '默认模型', d.subagentModel || ''));
  }
  for (const name of d.options) els.defaultModelSelect.appendChild(new Option(name, name));
  els.defaultModelSelect.value = d.subagentModel;
  els.defaultModelLabel.textContent = d.subagentModel ? d.subagentModel.replace(/^deepseek-/i, '') : '默认模型';
  els.effortSelect.innerHTML = '';
  els.effortSelect.appendChild(new Option('默认', ''));
  els.effortSelect.appendChild(new Option('低', 'low'));
  els.effortSelect.appendChild(new Option('中', 'medium'));
  els.effortSelect.appendChild(new Option('高', 'high'));
  els.effortSelect.appendChild(new Option('超高', 'xhigh'));
  els.effortSelect.appendChild(new Option('最高', 'max'));
  if (d.effort && !['low', 'medium', 'high', 'xhigh', 'max'].includes(d.effort)) {
    els.effortSelect.appendChild(new Option(d.effort, d.effort));
  }
  els.effortSelect.value = d.effort;
}

async function saveModelDefaults(patch) {
  const res = await ipc.setModelDefaults(patch);
  if (!res || !res.ok) showToast('保存失败: ' + ((res && res.error) || '未知错误'));
  refreshModelDefaults();
}

els.defaultModelSelect.addEventListener('change', () => saveModelDefaults({ subagentModel: els.defaultModelSelect.value }));
els.effortSelect.addEventListener('change', () => saveModelDefaults({ effort: els.effortSelect.value }));

async function applyModelFile(model) {
  if (model.active) return;
  const res = await ipc.applyModel(model.file);
  if (!res || !res.ok) {
    showToast('切换失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  showToast('已切换到 ' + model.name);
  refreshModelChip();
  if (els.settingsModal.classList.contains('hidden')) return;
  loadModels();
}

function showModelMenu() {
  if (!els.ctxMenu.classList.contains('hidden')) {
    hideContextMenu();
    return;
  }
  ipc.listModels().then((data) => {
    if (!data.models.length) {
      showToast('未找到模型设置文件');
      return;
    }
    const items = data.models.map((m) => ({
      label: m.name,
      active: m.active,
      run: () => applyModelFile(m)
    }));
    const rect = els.modelChip.getBoundingClientRect();
    showContextMenu(items, rect.right - 260, rect.top - 4, true, 260);
  });
}

function showSkillMenu() {
  if (!els.ctxMenu.classList.contains('hidden')) {
    hideContextMenu();
    return;
  }
  ipc.listSkills().then((list) => {
    if (!list.length) {
      showToast('未找到技能');
      return;
    }
    const items = list.map((s) => ({
      label: '/' + s.name,
      desc: s.summary || s.description || '',
      detail: s.detail || '',
      run: () => insertText('/' + s.name + ' ')
    }));
    const rect = els.skillBtn.getBoundingClientRect();
    showContextMenu(items, rect.left, rect.top - 4, true, state.uiSizes.skillMenuWidth, state.uiSizes.skillMenuHeight, 'skill-menu');
  });
}

function startModelRename(li, nameEl, model) {
  if (li.querySelector('.model-rename')) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'model-rename';
  input.value = model.name;
  nameEl.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const value = input.value.trim();
    if (save && value !== model.name) {
      const names = Object.assign({}, state.modelNames);
      if (value && value !== model.defaultName) names[model.file] = value;
      else delete names[model.file];
      state.modelNames = names;
      await ipc.saveSettings({ modelNames: names });
      refreshModelChip();
    }
    loadModels();
  };
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      finish(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      finish(false);
    }
  });
  input.addEventListener('blur', () => finish(true));
}

async function loadModels() {
  els.modelList.innerHTML = '';
  const data = await ipc.listModels();
  if (!data.models.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = '未找到模型设置文件';
    els.modelList.appendChild(li);
    return;
  }
  for (const model of data.models) {
    const li = document.createElement('li');
    if (model.active) li.className = 'active';
    const btn = document.createElement('button');
    btn.className = 'model-btn';
    const name = document.createElement('div');
    name.className = 'model-name';
    name.textContent = model.name;
    const file = document.createElement('div');
    file.className = 'model-file';
    file.textContent = model.file;
    btn.append(name, file);
    btn.addEventListener('click', () => applyModelFile(model));
    li.appendChild(btn);
    if (model.active) {
      const tag = document.createElement('span');
      tag.className = 'model-active';
      tag.textContent = '使用中';
      li.appendChild(tag);
    }
    const edit = document.createElement('button');
    edit.className = 'model-tool';
    edit.textContent = '编辑';
    edit.addEventListener('click', async () => {
      const res = await ipc.editModel(model.file);
      if (!res || !res.ok) showToast('打开 VS Code 失败: ' + ((res && res.error) || '未知错误'));
    });
    const rename = document.createElement('button');
    rename.className = 'model-tool';
    rename.textContent = '重命名';
    rename.addEventListener('click', () => startModelRename(li, name, model));
    const iconPreview = document.createElement('img');
    iconPreview.className = 'model-icon-preview';
    iconPreview.src = modelIconSrc(model.name);
    iconPreview.title = '对话页图标';
    const pickIcon = document.createElement('button');
    pickIcon.className = 'model-tool';
    pickIcon.textContent = '图标';
    pickIcon.addEventListener('click', async () => {
      const res = await ipc.pickModelIcon();
      if (!res || !res.ok) return;
      const map = Object.assign({}, state.modelIcons);
      map[model.name] = res.path;
      state.modelIcons = map;
      await ipc.saveSettings({ modelIcons: map });
      iconPreview.src = modelIconSrc(model.name);
      showToast('图标已更新');
    });
    li.append(edit, rename, iconPreview, pickIcon);
    els.modelList.appendChild(li);
  }
}

els.newTab.addEventListener('click', () => {
  const tab = activeTab();
  createChatTab(tab ? tab.cwd : state.browsePath || state.cwd);
});
els.winMin.addEventListener('click', () => ipc.windowMinimize());
els.winMax.addEventListener('click', async () => {
  applyMaximized(await ipc.windowToggleMax());
});
els.winClose.addEventListener('click', () => ipc.windowClose());
ipc.onMaximized(applyMaximized);
els.titlebar.addEventListener('dblclick', (e) => {
  if (e.target.closest('button')) return;
  els.winMax.click();
});
els.refresh.addEventListener('click', () => {
  refreshAllPanels();
  rotatePoem();
});
els.globalSearch.addEventListener('input', renderGlobalHistory);
els.currentSearch.addEventListener('input', renderCurrentHistory);
for (const input of [els.globalSearch, els.currentSearch]) {
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (input.value) {
      input.value = '';
      input.dispatchEvent(new Event('input'));
    } else {
      input.blur();
    }
  });
}
els.send.addEventListener('click', sendPrompt);
els.clearBtn.addEventListener('click', () => {
  setPromptText('');
  els.prompt.focus();
});
els.settingsBtn.addEventListener('click', showSettings);
els.skillBtn.addEventListener('click', showSkillMenu);
els.modelChip.addEventListener('click', showModelMenu);
els.modelAdd.addEventListener('click', async () => {
  const name = els.modelAddName.value.trim();
  if (!name) {
    els.modelAddName.focus();
    showToast('请输入模型显示名称');
    return;
  }
  const res = await ipc.createModel(name);
  if (!res || !res.ok) {
    showToast('新建失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  state.modelNames[res.file] = res.name;
  els.modelAddName.value = '';
  showToast('已新建 ' + res.name + '，请在 VS Code 中完成配置');
  loadModels();
  refreshModelChip();
  const opened = await ipc.editModel(res.file);
  if (!opened || !opened.ok) showToast('打开 VS Code 失败: ' + ((opened && opened.error) || '未知错误'));
});
els.settingsClose.addEventListener('click', hideSettings);
els.settingsModal.addEventListener('click', (e) => {
  if (e.target === els.settingsModal) hideSettings();
});
els.settingsTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.settings-tab');
  if (btn) switchSettingsTab(btn.dataset.tab);
});
els.appearanceSearch.addEventListener('input', filterAppearance);
els.appearanceScheme.addEventListener('change', switchAppearanceScheme);
els.appearanceSchemeSave.addEventListener('click', saveAppearanceScheme);
els.appearanceSchemeDel.addEventListener('click', deleteAppearanceScheme);
els.appearanceExport.addEventListener('click', exportAppearanceScheme);
els.appearanceImport.addEventListener('click', importAppearanceScheme);
els.appearanceImportFile.addEventListener('change', onAppearanceImportFile);
els.appearanceReset.addEventListener('click', resetAppearance);
els.appearanceSave.addEventListener('click', saveAppearance);
els.quickAdd.addEventListener('click', async () => {
  const label = els.quickLabel.value.trim();
  const command = els.quickCommand.value.trim();
  if (!command) {
    els.quickCommand.focus();
    showToast('请输入指令内容');
    return;
  }
  const list = collectQuickRows();
  list.push({ label, command });
  const saved = await ipc.saveQuickCommands(list);
  state.quick = saved;
  renderQuickbar(saved);
  renderQuickEditor(saved);
  els.quickLabel.value = '';
  els.quickCommand.value = '';
  els.quickCommand.focus();
  showToast('快捷指令已添加');
});
els.quickFolderName.addEventListener('change', applyQuickFolderName);
els.quickSave.addEventListener('click', saveQuickEditor);
els.collapseBtn.addEventListener('click', async () => {
  if (state.collapsed) await closePeek();
  state.collapsed = !state.collapsed;
  applyCompact();
  await ipc.setCompact(state.collapsed ? state.compactSide : '');
});
els.perfSave.addEventListener('click', async () => {
  const enabled = els.lowMemory.checked;
  state.lowMemory = enabled;
  await ipc.saveSettings({ lowMemory: enabled });
  showToast(enabled ? '已开启低内存模式，重启应用后生效' : '已关闭低内存模式，重启应用后生效');
});
els.shotDirPick.addEventListener('click', async () => {
  const dir = await ipc.pickDir();
  if (dir) els.shotDir.value = dir;
});
els.shotDirSave.addEventListener('click', async () => {
  state.shotDir = els.shotDir.value.trim();
  await ipc.saveSettings({ shotDir: state.shotDir });
  showToast('截图存放路径已保存');
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Delete' && e.key !== 'Backspace') return;
  const t = activeTab();
  const v = t && t.anno;
  if (!v || v.tool !== 'select' || v.selected == null || !v.ops[v.selected]) return;
  if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) return;
  e.preventDefault();
  v.ops.splice(v.selected, 1);
  v.selected = null;
  v.dirty = true;
  v.redraw();
});
ipc.onNotice(showToast);
document.addEventListener('click', (e) => {
  if (els.ctxMenu.contains(e.target) || e.target.closest('#skill-btn') || e.target.closest('#model-chip')) return;
  hideContextMenu();
}, true);
els.tabs.addEventListener('mouseover', (e) => {
  if (!state.collapsed) return;
  const btn = e.target.closest('.tab');
  const tab = btn ? state.tabs.find((t) => t.el === btn) : null;
  if (tab) openPeek(tab);
});
els.tabs.addEventListener('mouseleave', () => {
  if (state.collapsed && state.peek.open) schedulePeekClose();
});
ipc.onPeekHover((inside) => {
  if (!state.peek.open) return;
  if (inside) clearTimeout(peekCloseTimer);
  else schedulePeekClose();
});
ipc.onPeekClosed(() => {
  clearTimeout(peekCloseTimer);
  state.peek.open = false;
  state.peek.tab = null;
});
ipc.onPeekSubmit((text) => {
  if (!state.collapsed || !state.peek.tab) return;
  sendChatText(state.peek.tab, text);
});
document.addEventListener('contextmenu', (e) => {
  if (!els.ctxMenu.contains(e.target)) hideContextMenu();
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hideContextMenu();
    hideQuickFolder();
  }
});
window.addEventListener('blur', () => {
  hideContextMenu();
  hideQuickFolder();
});
document.addEventListener('dragend', resetQuickDrag);
document.addEventListener('click', (e) => {
  if (e.target.closest('#quick-folder') || els.quickFolderMenu.contains(e.target)) return;
  hideQuickFolder();
}, true);
els.quickbar.addEventListener('dragover', (e) => {
  if (!quickDrag || e.target !== els.quickbar) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  els.quickbar.classList.add('drop-hot');
});
els.quickbar.addEventListener('dragleave', (e) => {
  if (e.target === els.quickbar) els.quickbar.classList.remove('drop-hot');
});
els.quickbar.addEventListener('drop', (e) => {
  if (!quickDrag || e.target !== els.quickbar) return;
  e.preventDefault();
  els.quickbar.classList.remove('drop-hot');
  dropQuickToTopEnd();
});

els.prompt.addEventListener('keydown', (e) => {
  if (!els.cmdHint.classList.contains('hidden')) {
    const rows = els.cmdHint.querySelectorAll('.cmd-hint-row');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      cmdHintIndex = e.key === 'ArrowDown' ? Math.min(rows.length - 1, cmdHintIndex + 1) : Math.max(0, cmdHintIndex - 1);
      renderCmdHint();
      return;
    }
    if ((e.key === 'Enter' || e.key === 'Tab') && cmdHintIndex >= 0 && rows[cmdHintIndex]) {
      e.preventDefault();
      applyCmdHint(rows[cmdHintIndex].querySelector('.cmd-name').textContent);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideCmdHint();
      return;
    }
  }
  if (e.key === 'Escape' && !getPromptText().trim()) {
    const tab = activeTab();
    if (tab && tab.kind === 'chat' && tab.busy) {
      e.preventDefault();
      tab.interrupting = true;
      ipc.chatInterrupt(tab.clientId);
    }
  }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    sendPrompt();
  }
});
els.prompt.addEventListener('paste', handlePaste);
let promptThumbTimer = null;
els.prompt.addEventListener('click', async (e) => {
  const thumb = e.target && e.target.closest ? e.target.closest('.prompt-thumb') : null;
  if (thumb && thumb.dataset.path) {
    clearTimeout(promptThumbTimer);
    const file = thumb.dataset.path;
    promptThumbTimer = setTimeout(() => showImagePreview(file), 230);
    return;
  }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
  let node = sel.anchorNode;
  let off = sel.anchorOffset;
  if (!node || !els.prompt.contains(node)) return;
  if (node.nodeType === 1) {
    const child = node.childNodes[Math.max(0, off - 1)];
    if (child && child.nodeType === 3) {
      node = child;
      off = child.nodeValue.length;
    }
  }
  if (node.nodeType !== 3) return;
  const text = node.nodeValue || '';
  let token = '';
  const quoted = [...text.matchAll(/"([^"]+)"/g)].find((m) => off > m.index && off <= m.index + m[0].length);
  if (quoted) token = quoted[1];
  else {
    let s = off;
    let t = off;
    while (s > 0 && !/[\s"]/.test(text[s - 1])) s--;
    while (t < text.length && !/[\s"]/.test(text[t])) t++;
    token = text.slice(s, t);
  }
  if (!token || !/[\\/]/.test(token)) return;
  const info = await ipc.probePath(token);
  if (!info || !info.exists) return;
  if (info.isImage) showImagePreview(token);
  else openWith(token, 'explorer');
});
els.prompt.addEventListener('dblclick', (e) => {
  const thumb = e.target && e.target.closest ? e.target.closest('.prompt-thumb') : null;
  if (!thumb || !thumb.dataset.path) return;
  clearTimeout(promptThumbTimer);
  openFileTab(thumb.dataset.path);
});
els.prompt.addEventListener('input', () => {
  const txt = getPromptText();
  if (!txt.trim() && !els.prompt.querySelector('.prompt-thumb') && els.prompt.innerHTML) els.prompt.innerHTML = '';
});
let cmdHintIndex = -1;
function cmdHintList() {
  const map = new Map();
  for (const pair of BUILTIN_COMMANDS) map.set(pair[0], pair[1]);
  for (const item of state.quick || []) {
    if (item && item.command) map.set(item.command, item.label || item.command);
  }
  return [...map.entries()];
}
function hideCmdHint() {
  els.cmdHint.classList.add('hidden');
  els.cmdHint.innerHTML = '';
  cmdHintIndex = -1;
}
function renderCmdHint() {
  const value = getPromptText();
  if (!/^\/\S*$/.test(value) || value.length < 2) {
    hideCmdHint();
    return;
  }
  const q = value.toLowerCase();
  const matches = cmdHintList().filter((pair) => pair[0].toLowerCase().startsWith(q));
  if (!matches.length) {
    hideCmdHint();
    return;
  }
  els.cmdHint.innerHTML = '';
  matches.slice(0, 12).forEach((pair, idx) => {
    const row = document.createElement('div');
    row.className = 'cmd-hint-row' + (idx === cmdHintIndex ? ' active' : '');
    const name = document.createElement('span');
    name.className = 'cmd-name';
    name.textContent = pair[0];
    const desc = document.createElement('span');
    desc.className = 'cmd-desc';
    desc.textContent = pair[1];
    row.append(name, desc);
    row.addEventListener('mousedown', (e) => {
      e.preventDefault();
      applyCmdHint(pair[0]);
    });
    els.cmdHint.appendChild(row);
  });
  els.cmdHint.style.bottom = els.prompt.offsetHeight + 22 + 'px';
  els.cmdHint.classList.remove('hidden');
}
function applyCmdHint(cmd) {
  setPromptText(cmd + ' ');
  hideCmdHint();
  els.prompt.focus();
  const r = document.createRange();
  r.selectNodeContents(els.prompt);
  r.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}
els.prompt.addEventListener('input', () => {
  cmdHintIndex = -1;
  renderCmdHint();
});
document.addEventListener('mousedown', (e) => {
  if (!els.cmdHint.classList.contains('hidden') && !els.cmdHint.contains(e.target) && e.target !== els.prompt) hideCmdHint();
});
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('dragging');
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('dragging');
});
document.addEventListener('drop', handleDrop);
document.addEventListener('keydown', (e) => {
  if (e.target && e.target.closest && e.target.closest('.file-pane')) return;
  if (e.ctrlKey && e.key === 'Enter' && document.activeElement !== els.prompt) {
    e.preventDefault();
    sendPrompt();
  }
});


function applyLayoutVars() {
  const view = computeLayoutView();
  layoutView.histLeft = view.histLeft;
  layoutView.chatLeft = view.chatLeft;
  layoutView.histSplit = view.histSplit;
  layoutView.chatSplit = view.chatSplit;
  const style = document.documentElement.style;
  style.setProperty('--hist-left', Math.round(view.histLeft) + 'px');
  style.setProperty('--chat-left', Math.round(view.chatLeft) + 'px');
  style.setProperty('--hist-split', Math.round(view.histSplit) + 'px');
  style.setProperty('--chat-split', Math.round(view.chatSplit) + 'px');
}

function initLayout(settings) {
  const H = layoutHeight();
  const browse = state.ranges.browseWidth;
  const current = state.ranges.currentHeight;
  const savedHist = Number(settings.histLeft);
  const savedChat = Number(settings.chatLeft);
  layout.histLeft = Number.isFinite(savedHist) && savedHist > 0 ? savedHist : clampWidth(260, browse.min, browse.max);
  layout.chatLeft = Number.isFinite(savedChat) && savedChat > 0 ? savedChat : layout.histLeft + 340;
  const savedH3 = Number(settings.currentHeight);
  const h3 = Number.isFinite(savedH3) && savedH3 > 0 ? savedH3 : clampWidth(Math.round(H * 0.2), current.min, current.max);
  layout.histSplit = H - h3;
  const savedH5 = Number(settings.inputHeight);
  const h5 = Number.isFinite(savedH5) && savedH5 > 0 ? savedH5 : clampWidth(Math.round(H * 0.2), 120, Math.max(120, Math.min(Math.round(H * 0.6), H - 90)));
  layout.chatSplit = H - h5;
  layout.ready = true;
  applyLayoutVars();
}

function saveLayout() {
  const H = layoutHeight();
  const view = computeLayoutView();
  ipc.saveSettings({
    histLeft: Math.round(view.histLeft),
    chatLeft: Math.round(view.chatLeft),
    histSplit: Math.round(view.histSplit),
    chatSplit: Math.round(view.chatSplit),
    currentHeight: Math.round(H - view.histSplit),
    inputHeight: Math.round(H - view.chatSplit)
  });
}

function bindLayoutDrag(handle, kind) {
  if (!handle) return;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let base = null;

  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !layout.ready) return;
    e.preventDefault();
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    base = {
      histLeft: layoutView.histLeft,
      chatLeft: layoutView.chatLeft,
      histSplit: layoutView.histSplit,
      chatSplit: layoutView.chatSplit
    };
    document.body.classList.add('resizing');
    document.body.style.cursor = kind === 'hist-split' || kind === 'chat-split' ? 'row-resize' : 'col-resize';
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const W = layoutWidth();
    const H = layoutHeight();
    if (kind === 'hist-left') {
      const browse = state.ranges.browseWidth;
      const stripMin = Math.max(140, Math.min(state.ranges.historyWidth.min, 240));
      const minChat = minChatWidth();
      const desired = base.histLeft + e.clientX - startX;
      const slackLimit = base.chatLeft - stripMin;
      if (desired <= slackLimit) {
        layout.histLeft = clampWidth(desired, browse.min, Math.min(browse.max, slackLimit));
        layout.chatLeft = base.chatLeft;
      } else {
        layout.histLeft = clampWidth(desired, browse.min, Math.min(browse.max, W - minChat - stripMin));
        layout.chatLeft = layout.histLeft + stripMin;
      }
    } else if (kind === 'chat-left') {
      const history = state.ranges.historyWidth;
      const stripMin = Math.max(140, Math.min(history.min, 240));
      const minChat = minChatWidth();
      layout.chatLeft = clampWidth(base.chatLeft + e.clientX - startX, base.histLeft + stripMin, Math.min(base.histLeft + history.max, Math.max(base.histLeft + stripMin, W - minChat)));
    } else if (kind === 'hist-split') {
      const current = state.ranges.currentHeight;
      const h3 = clampWidth(H - (base.histSplit + e.clientY - startY), Math.max(90, current.min), Math.max(90, Math.min(current.max, H - 90)));
      layout.histSplit = H - h3;
    } else if (kind === 'chat-split') {
      const h5 = clampWidth(H - (base.chatSplit + e.clientY - startY), 120, Math.max(120, Math.min(Math.round(H * 0.6), H - 90)));
      layout.chatSplit = H - h5;
    }
    applyLayoutVars();
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove('resizing');
    document.body.style.cursor = '';
    saveLayout();
  });
}

bindLayoutDrag(els.resizerBrowse, 'hist-left');
bindLayoutDrag(els.resizerHistory, 'chat-left');
bindLayoutDrag(els.resizerCurrent, 'hist-split');
bindLayoutDrag(els.resizerPrompt, 'chat-split');

window.addEventListener('resize', () => {
  if (!layout.ready) return;
  applyLayoutVars();
  applyFavoritesRatio(false);
});

(async function init() {
  const settings = await ipc.loadSettings();
  state.ranges = mergeRanges(settings.layoutRanges);
  state.uiSizes = mergeUiSizes(settings.uiSizes);
  applyUiSizes(state.uiSizes);
  applyFontScale(Number(settings.fontScale) || 100);
  state.theme = normalizeTheme(settings.theme);
  const legacySizes = settings.uiSizes && typeof settings.uiSizes === 'object' ? settings.uiSizes : {};
  for (const [id, value] of [
    ['--poem-tag-size', legacySizes.poemTagSize],
    ['--poem-tag-x', legacySizes.poemTagX],
    ['--poem-quote-size', legacySizes.poemQuoteSize],
    ['--poem-quote-x', legacySizes.poemQuoteX],
    ['--poem-title-size', legacySizes.poemTitleSize],
    ['--poem-title-x', legacySizes.poemTitleX],
    ['--poem-y', legacySizes.poemY]
  ]) {
    if (!state.theme.tokens[id] && Number.isFinite(Number(value)) && value !== null && value !== '') {
      state.theme.tokens[id] = Math.round(Number(value)) + 'px';
    }
  }
  const legacyGradient = settings.bgGradient && typeof settings.bgGradient === 'object' ? settings.bgGradient : {};
  let gradientMigrated = false;
  for (const [id, key, unit] of [
    ['--bg-from', 'from', ''],
    ['--bg-mid', 'mid', ''],
    ['--bg-to', 'to', ''],
    ['--bg-angle', 'angle', 'deg'],
    ['--titlebar-bg', 'titlebar', ''],
    ['--head-bg', 'head', '']
  ]) {
    const value = legacyGradient[key];
    if (!state.theme.tokens[id] && value != null && String(value).trim()) {
      if (unit === 'deg') {
        if (Number.isFinite(Number(value))) {
          state.theme.tokens[id] = Math.round(Number(value)) + unit;
          gradientMigrated = true;
        }
      } else {
        state.theme.tokens[id] = String(value).trim();
        gradientMigrated = true;
      }
    }
  }
  window.Theme.apply(state.theme.tokens);
  if (gradientMigrated) ipc.saveSettings({ bgGradient: {}, theme: state.theme });
  state.lowMemory = settings.lowMemory !== false;
  initLayout(settings);
  initFavoritesRatio(settings);
  if (Number.isFinite(Number(settings.mdOutlineWidth)) && Number(settings.mdOutlineWidth) > 0) {
    setMdOutlineWidth(Number(settings.mdOutlineWidth));
  }
  state.compactSide = 'right';
  if (Number.isFinite(Number(settings.peekWidth))) state.peekWidth = Math.round(Number(settings.peekWidth));
  if (Number.isFinite(Number(settings.peekHeight))) state.peekHeight = Math.round(Number(settings.peekHeight));
  state.modelNames = settings.modelNames || {};
  state.shotDir = settings.shotDir || '';
  state.modelIcons = settings.modelIcons || {};
  state.poemFonts = normalizePoemFonts(settings.poemFonts);
  state.chatDetailsHeight = Number(settings.chatDetailsHeight) > 0 ? Math.round(Number(settings.chatDetailsHeight)) : 0;
  state.favorites = Array.isArray(settings.favorites) ? settings.favorites.filter((p) => typeof p === 'string' && p.trim()) : [];
  state.quickFolderName = typeof settings.quickFolderName === 'string' && settings.quickFolderName.trim() ? settings.quickFolderName.trim() : '快捷指令夹';
  renderFavorites();
  applyCompact();
  try {
    const fromXlsx = await ipc.loadPoems();
    state.poems = Array.isArray(fromXlsx) && fromXlsx.length ? fromXlsx : await (await fetch('welcome-poems.json')).json();
  } catch (err) {
    try {
      state.poems = await (await fetch('welcome-poems.json')).json();
    } catch (err2) {
      state.poems = [];
    }
  }
  if (state.poems.length) state.poemIndex = Math.floor(Math.random() * state.poems.length);
  applyPoemFonts();
  await initPoemFontSelects();
  ['tag', 'quote', 'title'].forEach(bindPoemFontSelect);
  if (!els.welcomePane) {
    const pane = document.createElement('div');
    pane.className = 'term-pane chat-pane';
    const log = document.createElement('div');
    log.className = 'chat-log';
    log.appendChild(buildWelcomePage(log));
    pane.appendChild(log);
    els.terminals.insertBefore(pane, els.terminals.firstChild);
    els.welcomePane = pane;
    updateWelcomeVisibility();
    requestAnimationFrame(() => fitPoemCard(pane.querySelector('.welcome-stage')));
  }
  await loadQuickCommands();
  refreshModelChip();
  await loadHistory();
  await loadDrivesRoot();
})();
