const ipc = window.api;

const els = {
  tabs: document.getElementById('tabs'),
  newTab: document.getElementById('new-tab'),
  terminals: document.getElementById('terminals'),
  composer: document.getElementById('composer'),
  prompt: document.getElementById('prompt'),
  send: document.getElementById('send'),
  quickbar: document.getElementById('quickbar'),
  quickFolderMenu: document.getElementById('quick-folder-menu'),
  skillBtn: document.getElementById('skill-btn'),
  modelChip: document.getElementById('model-chip'),
  modelChipName: document.getElementById('model-chip-name'),
  defaultModelSelect: document.getElementById('default-model-select'),
  defaultModelLabel: document.getElementById('default-model-label'),
  effortSelect: document.getElementById('effort-select'),
  peekPanel: document.getElementById('peek-panel'),
  peekBody: document.getElementById('peek-body'),
  peekTitle: document.getElementById('peek-title'),
  cmdHint: document.getElementById('cmd-hint'),
  resizerPrompt: document.getElementById('resizer-prompt'),
  globalHistory: document.getElementById('global-history'),
  currentHistory: document.getElementById('current-history'),
  currentCwd: document.getElementById('current-cwd'),
  refresh: document.getElementById('refresh-history'),
  globalCount: document.getElementById('global-count'),
  currentCount: document.getElementById('current-count'),
  globalSearch: document.getElementById('global-search'),
  currentSearch: document.getElementById('current-search'),
  browsePath: document.getElementById('browse-path'),
  browseList: document.getElementById('browse-list'),
  favorites: document.getElementById('favorites'),
  favList: document.getElementById('fav-list'),
  resizerFavorites: document.getElementById('resizer-favorites'),
  ctxMenu: document.getElementById('ctx-menu'),
  skillDetail: document.getElementById('skill-detail'),
  browseCol: document.getElementById('browse-col'),
  historyCol: document.getElementById('history-col'),
  resizerBrowse: document.getElementById('resizer-browse'),
  resizerHistory: document.getElementById('resizer-history'),
  currentHistory: document.getElementById('current-history'),
  resizerCurrent: document.getElementById('resizer-current'),
  clearBtn: document.getElementById('clear-btn'),
  settingsBtn: document.getElementById('settings-btn'),
  settingsModal: document.getElementById('settings-modal'),
  settingsClose: document.getElementById('settings-close'),
  settingsTabs: document.getElementById('settings-tabs'),
  modelList: document.getElementById('model-list'),
  modelAddName: document.getElementById('model-add-name'),
  modelAdd: document.getElementById('model-add'),
  quickRows: document.getElementById('quick-rows'),
  quickFolderName: document.getElementById('quick-folder-name'),
  quickLabel: document.getElementById('quick-label'),
  quickCommand: document.getElementById('quick-command'),
  quickAdd: document.getElementById('quick-add'),
  quickSave: document.getElementById('quick-save'),
  welcomePane: null,
  peekWidth: document.getElementById('peek-width'),
  peekHeight: document.getElementById('peek-height'),
  fontScale: document.getElementById('font-scale'),
  settingsPerf: document.getElementById('settings-perf'),
  lowMemory: document.getElementById('low-memory'),
  perfSave: document.getElementById('perf-save'),
  settingsPath: document.getElementById('settings-path'),
  shotDir: document.getElementById('shot-dir'),
  shotDirPick: document.getElementById('shot-dir-pick'),
  shotDirSave: document.getElementById('shot-dir-save'),
  rangeBrowseMin: document.getElementById('range-browse-min'),
  rangeBrowseMax: document.getElementById('range-browse-max'),
  rangeHistoryMin: document.getElementById('range-history-min'),
  rangeHistoryMax: document.getElementById('range-history-max'),
  rangeCurrentMin: document.getElementById('range-current-min'),
  rangeCurrentMax: document.getElementById('range-current-max'),
  rangeCompactMin: document.getElementById('range-compact-min'),
  rangeCompactMax: document.getElementById('range-compact-max'),
  uiHistLeft: document.getElementById('ui-hist-left'),
  uiHistoryWidth: document.getElementById('ui-history-width'),
  uiCurrentHeight: document.getElementById('ui-current-height'),
  uiInputHeight: document.getElementById('ui-input-height'),
  uiMdOutline: document.getElementById('ui-md-outline'),
  uiFavRatio: document.getElementById('ui-fav-ratio'),
  uiColHead: document.getElementById('ui-col-head'),
  uiColResizer: document.getElementById('ui-col-resizer'),
  uiRowResizer: document.getElementById('ui-row-resizer'),
  uiScrollbar: document.getElementById('ui-scrollbar'),
  uiScrollbarRadius: document.getElementById('ui-scrollbar-radius'),
  uiListPadLeft: document.getElementById('ui-list-pad-left'),
  uiListPadRight: document.getElementById('ui-list-pad-right'),
  uiListPadTop: document.getElementById('ui-list-pad-top'),
  uiListPadBottom: document.getElementById('ui-list-pad-bottom'),
  uiCardPadX: document.getElementById('ui-card-pad-x'),
  uiCardPadY: document.getElementById('ui-card-pad-y'),
  uiCardGap: document.getElementById('ui-card-gap'),
  uiIconGap: document.getElementById('ui-icon-gap'),
  uiSkillMenuW: document.getElementById('ui-skill-menu-w'),
  uiSkillMenuH: document.getElementById('ui-skill-menu-h'),
  uiSkillDetailW: document.getElementById('ui-skill-detail-w'),
  uiSkillDetailH: document.getElementById('ui-skill-detail-h'),
  poemFontTag: document.getElementById('poem-font-tag'),
  poemFontQuote: document.getElementById('poem-font-quote'),
  poemFontTitle: document.getElementById('poem-font-title'),
  collapseBtn: document.getElementById('collapse-btn'),
  titlebar: document.getElementById('titlebar'),
  winMin: document.getElementById('win-min'),
  winMax: document.getElementById('win-max'),
  winClose: document.getElementById('win-close'),
  toast: document.getElementById('toast'),
  settingsAppearance: document.getElementById('settings-appearance'),
  appearanceSearch: document.getElementById('appearance-search'),
  appearanceScheme: document.getElementById('appearance-scheme'),
  appearanceSchemeName: document.getElementById('appearance-scheme-name'),
  appearanceSchemeSave: document.getElementById('appearance-scheme-save'),
  appearanceSchemeDel: document.getElementById('appearance-scheme-del'),
  appearanceExport: document.getElementById('appearance-export'),
  appearanceImport: document.getElementById('appearance-import'),
  appearanceImportFile: document.getElementById('appearance-import-file'),
  appearanceReset: document.getElementById('appearance-reset'),
  appearanceList: document.getElementById('appearance-list'),
  appearanceSave: document.getElementById('appearance-save'),
  appearanceStatus: document.getElementById('appearance-status')
};

const state = {
  tabs: [],
  activeClientId: null,
  cwd: '',
  seq: 0,
  browsePath: '',
  selectedPath: '',
  browseEditing: false,
  browseTree: [],
  favorites: [],
  favTree: [],
  picked: null,
  currentTarget: '',
  quick: [],
  quickFolderName: '快捷指令夹',
  compactSide: 'right',
  collapsed: false,
  modelNames: {},
  modelIcons: {},
  activeModelName: '',
  poems: [],
  poemIndex: 0,
  sessions: [],
  fontScale: 1,
  peekWidth: 0,
  peekHeight: 0,
  lowMemory: true,
  peek: { tab: null, mounted: null, open: false },
  ranges: {
    browseWidth: { min: 160, max: 480 },
    historyWidth: { min: 200, max: 560 },
    currentHeight: { min: 80, max: 600 },
    compactWidth: { min: 1, max: 600 }
  },
  uiSizes: {},
  theme: { tokens: {}, schemes: {}, active: '' }
};

const RANGE_KEYS = ['browseWidth', 'historyWidth', 'currentHeight', 'compactWidth'];

const UI_SIZE_KEYS = ['colResizer', 'rowResizer', 'scrollbar', 'scrollbarRadius', 'listPadLeft', 'listPadRight', 'listPadTop', 'listPadBottom', 'cardPadX', 'cardPadY', 'cardGap', 'iconGap', 'colHead', 'skillMenuWidth', 'skillMenuHeight', 'skillDetailWidth', 'skillDetailHeight'];

const DEFAULT_UI_SIZES = {
  colResizer: 6,
  rowResizer: 6,
  scrollbar: 8,
  scrollbarRadius: 4,
  listPadLeft: 6,
  listPadRight: 2,
  listPadTop: 6,
  listPadBottom: 6,
  cardPadX: 6,
  cardPadY: 8,
  cardGap: 4,
  iconGap: 9,
  colHead: 36,
  skillMenuWidth: 340,
  skillMenuHeight: 320,
  skillDetailWidth: 380,
  skillDetailHeight: 300
};

function mergeUiSizes(input) {
  const next = {};
  for (const key of UI_SIZE_KEYS) {
    const n = Number(input && input[key]);
    next[key] = Number.isFinite(n) && n > 0 ? n : DEFAULT_UI_SIZES[key];
  }
  return next;
}

function normalizeRange(key, min, max) {
  const cur = state.ranges[key];
  let a = Math.round(Number(min));
  let b = Math.round(Number(max));
  if (!Number.isFinite(a) || a <= 0) a = cur.min;
  if (!Number.isFinite(b) || b <= 0) b = cur.max;
  if (b < a) b = a;
  return { min: a, max: b };
}

function mergeRanges(input) {
  const next = {};
  for (const key of RANGE_KEYS) {
    if (input && input[key]) {
      next[key] = normalizeRange(key, input[key].min, input[key].max);
    } else {
      next[key] = { min: state.ranges[key].min, max: state.ranges[key].max };
    }
  }
  return next;
}

function modelIconSrc(name) {
  const n = String(name || '');
  const mapped = state.modelIcons && state.modelIcons[n];
  if (mapped) {
    if (/^[a-zA-Z]:[\\/]/.test(mapped) || mapped.startsWith('/')) {
      return 'file:///' + encodeURI(mapped.replace(/\\/g, '/'));
    }
    return mapped;
  }
  return 'app-icon.svg';
}

function baseName(p) {
  if (!p) return '聊天';
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

function activeTab() {
  return state.tabs.find((t) => t.clientId === state.activeClientId) || null;
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.add('hidden'), 2200);
}

function markDone(tab) {
  clearTimeout(tab.idleTimer);
  tab.idleTimer = null;
  tab.busy = false;
  if (tab.done) return;
  tab.done = true;
  renderTabs();
  if (state.peek.open && state.peek.tab === tab) {
    ipc.sendPeekTitle(peekTitleText(tab));
    schedulePeekSync(tab);
  }
}

function clearDone(tab) {
  clearTimeout(tab.idleTimer);
  tab.idleTimer = null;
  tab.busy = true;
  if (!tab.done) return;
  tab.done = false;
  renderTabs();
  if (state.peek.open && state.peek.tab === tab) {
    ipc.sendPeekTitle(peekTitleText(tab));
    schedulePeekSync(tab);
  }
}

function renderTabs() {
  els.tabs.innerHTML = '';
  for (const tab of state.tabs) {
    const btn = document.createElement('button');
    btn.className =
      'tab' +
      (tab.clientId === state.activeClientId ? ' active' : '') +
      (tab.exited ? ' exited' : '') +
      (tab.done ? ' done' : '');
    btn.title = tab.cwd || '';
    tab.el = btn;
    const label = document.createElement('span');
    label.textContent = tab.title;
    const close = document.createElement('span');
    close.className = 'tab-close';
    close.textContent = '×';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTab(tab);
    });
    btn.append(label, close);
    btn.addEventListener('click', () => {
      activateTab(tab);
      if (state.collapsed) {
        if (state.peek.tab === tab && state.peek.open) closePeek();
        else openPeek(tab);
      }
    });
    btn.addEventListener('contextmenu', (e) => {
      if (!tab.cwd) return;
      e.preventDefault();
      showContextMenu([{ label: '管理员身份打开', run: () => openAsAdmin(tab.cwd) }], e.clientX, e.clientY);
    });
    els.tabs.appendChild(btn);
  }
  updateWelcomeVisibility();
}

function updateWelcomeVisibility() {
  if (!els.welcomePane) return;
  const welcome = !state.tabs.length;
  els.welcomePane.style.display = welcome ? '' : 'none';
  document.body.classList.toggle('chat-open', !welcome);
  document.body.classList.toggle('poem-welcome', welcome);
  if (els.prompt) els.prompt.dataset.placeholder = welcome ? '' : 'Ctrl+Enter 发送；Esc 中断当前回复';
}

let peekCloseTimer = null;

function peekTitleText(tab) {
  return tab.title + (tab.done ? ' · 已完成' : ' · 执行中');
}

function peekStatusText(tab) {
  const cards = tab.log ? tab.log.querySelectorAll('.chat-status-card .chat-stage-text') : null;
  const last = cards && cards.length ? cards[cards.length - 1].textContent : '';
  if (last) return last;
  return tab.done ? '已完成' : (tab.busy ? '执行中' : '待开始');
}

function peekAnswerHtml(tab) {
  const texts = tab.log ? tab.log.querySelectorAll('.chat-result .chat-text') : null;
  return texts && texts.length ? texts[texts.length - 1].innerHTML : '';
}

function peekPayload(tab) {
  const rect = tab.el ? tab.el.getBoundingClientRect() : null;
  return {
    ptyId: null,
    clientId: tab.clientId,
    title: peekTitleText(tab),
    status: peekStatusText(tab),
    answerHtml: peekAnswerHtml(tab),
    fontScale: state.fontScale || 1,
    topOffset: rect ? Math.round(rect.top) : 24,
    bottomOffset: rect ? Math.round(rect.bottom) : 73
  };
}

const peekSyncTimers = {};
function schedulePeekSync(tab, delay) {
  if (!state.peek.open || state.peek.tab !== tab) return;
  clearTimeout(peekSyncTimers[tab.clientId]);
  peekSyncTimers[tab.clientId] = setTimeout(() => {
    delete peekSyncTimers[tab.clientId];
    if (state.peek.open && state.peek.tab === tab) ipc.windowPeek(true, peekPayload(tab));
  }, delay == null ? 250 : delay);
}

async function openPeek(tab) {
  if (!state.collapsed || !tab || tab.kind === 'file') return;
  clearTimeout(peekCloseTimer);
  if (state.peek.open && state.peek.tab === tab) return;
  state.peek.tab = tab;
  state.peek.open = true;
  const res = await ipc.windowPeek(true, peekPayload(tab));
  if (!res || !res.ok) {
    state.peek.open = false;
    state.peek.tab = null;
  }
}

async function closePeek() {
  clearTimeout(peekCloseTimer);
  state.peek.tab = null;
  if (!state.peek.open) return;
  state.peek.open = false;
  await ipc.windowPeek(false);
}

function schedulePeekClose() {
  clearTimeout(peekCloseTimer);
  peekCloseTimer = setTimeout(() => closePeek(), 300);
}

function activateTab(tab) {
  const prev = state.tabs.find((t) => t.clientId === state.activeClientId);
  if (prev && prev.kind === 'chat') prev.draftHtml = els.prompt.innerHTML;
  else if (prev && state.draftOwnerId != null) {
    const owner = state.tabs.find((t) => t.clientId === state.draftOwnerId);
    if (owner) owner.draftHtml = els.prompt.innerHTML;
  }
  state.activeClientId = tab.clientId;
  clearPickedPath();
  for (const t of state.tabs) {
    t.pane.style.display = t.clientId === tab.clientId ? '' : 'none';
  }
  if (tab.kind === 'chat') {
    if (tab.draftHtml !== undefined) els.prompt.innerHTML = tab.draftHtml;
    els.send.disabled = false;
    state.draftOwnerId = tab.clientId;
  } else {
    if (prev && prev.kind === 'chat') els.prompt.innerHTML = prev.draftHtml;
    els.send.disabled = true;
    if (prev && prev.kind === 'chat') state.draftOwnerId = prev.clientId;
  }
  renderTabs();
  renderCurrentHistory();
}


function chatEsc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function chatInline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function chatMdTableRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

function chatMdTable(rows) {
  let out = '<div class="chat-table-wrap"><table class="chat-table">';
  rows.forEach((cells, i) => {
    const tag = i === 0 ? 'th' : 'td';
    out += '<tr>' + cells.map((c) => '<' + tag + '>' + chatInline(chatEsc(c)) + '</' + tag + '>').join('') + '</tr>';
  });
  return out + '</table></div>';
}

function chatMdText(text) {
  const lines = text.split('\n');
  let out = '';
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    const s = buf.join('\n');
    if (s.trim()) out += '<p>' + chatInline(chatEsc(s)).replace(/\n/g, '<br>') + '</p>';
    buf = [];
  };
  const isRow = (s) => /^\s*\|.*\|\s*$/.test(s);
  const isSep = (s) => /^\s*\|?[\s:|-]+\|?\s*$/.test(s) && s.indexOf('-') >= 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flush();
      const lv = h[1].length;
      out += '<h' + lv + '>' + chatInline(chatEsc(h[2])) + '</h' + lv + '>';
    } else if (isRow(line) && i + 1 < lines.length && isSep(lines[i + 1])) {
      flush();
      const rows = [chatMdTableRow(line)];
      i += 2;
      while (i < lines.length && isRow(lines[i])) {
        rows.push(chatMdTableRow(lines[i]));
        i++;
      }
      i--;
      out += chatMdTable(rows);
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      out += '<div class="chat-li">• ' + chatInline(chatEsc(line.replace(/^\s*[-*]\s+/, ''))) + '</div>';
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      flush();
      out += '<div class="chat-li">' + chatInline(chatEsc(line)) + '</div>';
    } else {
      buf.push(line);
    }
  }
  flush();
  return out;
}

function chatMd(text) {
  const parts = String(text).split('```');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 2 === 1) {
      let body = part;
      const nl = part.indexOf('\n');
      if (nl >= 0) body = part.slice(nl + 1);
      out += '<pre class="chat-code"><code>' + chatEsc(body.replace(/\n$/, '')) + '</code></pre>';
    } else {
      out += chatMdText(part);
    }
  }
  return out;
}

function chatScroll(tab, force) {
  if (force || tab.autoScroll) tab.log.scrollTop = tab.log.scrollHeight;
}

function chatAddNote(tab, text) {
  const d = document.createElement('div');
  d.className = 'chat-note';
  d.textContent = text;
  tab.log.appendChild(d);
  chatScroll(tab);
}

function chatAddUser(tab, text) {
  const empty = tab.log.querySelector('.chat-empty');
  if (empty) empty.remove();
  const row = document.createElement('div');
  row.className = 'chat-row chat-row-user';
  const d = document.createElement('div');
  d.className = 'chat-msg chat-user';
  d.textContent = text;
  row.appendChild(d);
  tab.log.appendChild(row);
  chatScroll(tab, true);
}

function chatAtomMarkup() {
  const orbit = (i) => '<span class="chat-atom-orbit chat-atom-orbit' + i + '"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="120"/></svg></span>';
  const arc = '<path d="M58.78 171.62 A83 39 -27 0 1 152.17 78.56"/><path d="M166.64 76.83 A83 39 -27 0 1 180.31 139.25"/>';
  const staticSvg = '<svg class="chat-atom-static" viewBox="0 0 256 256" aria-hidden="true">' +
    '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round">' +
    '<g>' + arc + '</g>' +
    '<g transform="rotate(120 128 128)">' + arc + '</g>' +
    '<g transform="rotate(240 128 128)">' + arc + '</g>' +
    '</g>' +
    '<circle cx="128" cy="128" r="14" fill="currentColor"/>' +
    '</svg>';
  return '<span class="chat-atom" aria-hidden="true">' +
    orbit(1) + orbit(2) + orbit(3) + staticSvg +
    '<span class="chat-atom-nucleus"></span>' +
    '</span>';
}

const CHAT_STAGES = {
  thinking: { title: '思考中 Thinking', desc: '理解用户需求' },
  tool: { title: '调用工具 Tool Call', desc: '执行工具调用' },
  verify: { title: '检验中 Verification', desc: '核验工具返回结果' },
  delivery: { title: '交付中 Delivery', desc: '整理并输出回复' },
  done: { title: '已完成！', desc: '本轮回复完成' },
  error: { title: '执行出错', desc: '' },
  interrupted: { title: '已中断', desc: '' }
};

function chatProgressEnsure(tab) {
  if (tab.progress) return tab.progress;
  const turn = tab.group || (tab.group = chatAddGroup(tab));
  const root = document.createElement('div');
  root.className = 'chat-progress hidden';
  const head = document.createElement('div');
  head.className = 'chat-status-card';
  head.innerHTML = chatAtomMarkup() + '<span class="chat-stage-text">' + CHAT_STAGES.thinking.title + '</span>';
  const details = document.createElement('details');
  details.className = 'chat-details';
  const summary = document.createElement('summary');
  summary.className = 'chat-details-summary';
  summary.innerHTML = '<span>详细内容</span><span class="chat-details-chevron"></span>';
  const body = document.createElement('div');
  body.className = 'chat-details-body';
  const list = document.createElement('div');
  list.className = 'chat-stage-list';
  body.appendChild(list);
  const grip = document.createElement('div');
  grip.className = 'chat-details-grip';
  details.append(summary, body, grip);
  details.addEventListener('toggle', () => {
    if (details.open && state.chatDetailsHeight > 0) {
      list.style.maxHeight = 'none';
      list.style.height = state.chatDetailsHeight + 'px';
    }
  });
  bindChatDetailsResize(details, list, grip);
  root.append(head, details);
  turn.appendChild(root);
  tab.progress = { root, head, list, details, body };
  return tab.progress;
}

function bindChatDetailsResize(details, list, grip) {
  let startY = 0;
  let startH = 0;
  const onMove = (e) => {
    const h = Math.max(80, Math.min(720, startH + e.clientY - startY));
    list.style.maxHeight = 'none';
    list.style.height = h + 'px';
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    const h = Math.round(list.getBoundingClientRect().height);
    state.chatDetailsHeight = h;
    ipc.saveSettings({ chatDetailsHeight: h });
  };
  grip.addEventListener('pointerdown', (e) => {
    if (!details.open) return;
    e.preventDefault();
    startY = e.clientY;
    startH = list.getBoundingClientRect().height;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

function chatStagePush(tab, key, text) {
  const p = chatProgressEnsure(tab);
  p.root.classList.remove('hidden');
  const last = p.list.lastElementChild;
  if (last && last.dataset.stage === key && key !== 'tool' && key !== 'done' && last.dataset.kind !== 'tool') {
    last.querySelector('.chat-stage-item-text').textContent = text;
    return last;
  }
  const item = document.createElement('div');
  item.className = 'chat-stage-item';
  item.dataset.stage = key;
  const span = document.createElement('span');
  span.className = 'chat-stage-item-text';
  span.textContent = text;
  item.appendChild(span);
  p.list.appendChild(item);
  p.list.scrollTop = p.list.scrollHeight;
  return item;
}

function chatStageAddTool(tab, name) {
  const p = chatProgressEnsure(tab);
  p.root.classList.remove('hidden');
  const item = document.createElement('details');
  item.className = 'chat-stage-item chat-stage-tool';
  item.dataset.stage = 'tool';
  item.dataset.kind = 'tool';
  const summary = document.createElement('summary');
  summary.className = 'chat-stage-item-text';
  summary.textContent = '调用工具 Tool Call：调用 ' + name;
  const body = document.createElement('div');
  body.className = 'chat-stage-tool-body';
  item.append(summary, body);
  p.list.appendChild(item);
  p.list.scrollTop = p.list.scrollHeight;
  return { item, body, summary };
}

function chatStageUpdateToolDesc(entry, name, inputText) {
  let info = {};
  try {
    info = typeof inputText === 'string' ? JSON.parse(inputText) : (inputText || {});
  } catch (err) {
    info = {};
  }
  const raw = info && (info.description || info.command || info.file_path || info.path || info.pattern || info.query);
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (s.length > 50) s = s.slice(0, 50) + '…';
  entry.summary.textContent = '调用工具 Tool Call：调用 ' + name + (s ? ' 进行 ' + s : '');
}

function chatSetStage(tab, key) {
  if (!tab.progress) return;
  const p = tab.progress;
  p.root.classList.remove('hidden');
  const meta = CHAT_STAGES[key] || CHAT_STAGES.thinking;
  p.head.querySelector('.chat-stage-text').textContent = meta.title;
  p.head.classList.toggle('done', key === 'done');
  p.head.classList.toggle('failed', key === 'error' || key === 'interrupted');
  schedulePeekSync(tab);
}

function chatAddGroup(tab) {
  const row = document.createElement('div');
  row.className = 'chat-row chat-row-ai';
  const avatar = document.createElement('img');
  avatar.className = 'chat-avatar chat-avatar-ai';
  avatar.src = modelIconSrc(state.activeModelName);
  avatar.alt = '';
  const d = document.createElement('div');
  d.className = 'chat-turn';
  row.append(avatar, d);
  tab.log.appendChild(row);
  chatScroll(tab, true);
  return d;
}

function chatAddText(tab, group) {
  let card = group.querySelector('.chat-result');
  if (!card) {
    card = document.createElement('div');
    card.className = 'chat-result';
    group.appendChild(card);
  }
  const d = document.createElement('div');
  d.className = 'chat-text';
  card.appendChild(d);
  return d;
}

function chatAddThinking(tab, group) {
  return document.createElement('div');
}

function chatSetToolInput(card, input) {
  let text;
  if (typeof input === 'string') {
    try {
      text = JSON.stringify(JSON.parse(input), null, 2);
    } catch (err) {
      text = input;
    }
  } else {
    try {
      text = JSON.stringify(input, null, 2);
    } catch (err) {
      text = String(input);
    }
  }
  card.querySelector('.chat-tool-input').textContent = text || '{}';
}

function chatAddToolCard(tab, container, name, id) {
  const card = document.createElement('div');
  card.className = 'chat-tool';
  card.dataset.toolId = id;
  const head = document.createElement('div');
  head.className = 'chat-tool-head';
  const dot = document.createElement('span');
  dot.className = 'chat-tool-dot';
  const nm = document.createElement('span');
  nm.className = 'chat-tool-name';
  nm.textContent = name;
  const st = document.createElement('span');
  st.className = 'chat-tool-status';
  st.textContent = '运行中';
  head.append(dot, nm, st);
  const input = document.createElement('pre');
  input.className = 'chat-tool-input';
  input.textContent = '参数生成中…';
  const result = document.createElement('div');
  result.className = 'chat-tool-result hidden';
  card.append(head, input, result);
  container.appendChild(card);
  tab.toolCards.set(id, card);
  chatScroll(tab);
  return card;
}

function chatAttachToolResult(card, text, isError) {
  card.classList.add('done');
  if (isError) card.classList.add('error');
  card.querySelector('.chat-tool-status').textContent = isError ? '失败' : '完成';
  const box = card.querySelector('.chat-tool-result');
  box.classList.remove('hidden');
  const pre = document.createElement('pre');
  const s = String(text == null ? '' : text);
  pre.textContent = s.length > 4000 ? s.slice(0, 4000) + '\n…' : s;
  box.appendChild(pre);
}

function chatResultText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => {
    if (b.type === 'text') return b.text || '';
    if (b.type === 'image') return '[图片]';
    return '';
  }).join('\n');
}

function chatRenderHistory(tab, events) {
  let group = null;
  let pushedThinking = false;
  for (const ev of events) {
    if (ev.role === 'user') {
      if (tab.progress) chatSetStage(tab, 'done');
      chatAddUser(tab, ev.text);
      group = null;
      tab.group = null;
      tab.progress = null;
      pushedThinking = false;
      continue;
    }
    if (!group) {
      group = chatAddGroup(tab);
      tab.group = group;
    }
    if (ev.role === 'assistant') {
      chatAddText(tab, group).innerHTML = chatMd(ev.text);
    } else if (ev.role === 'thinking') {
      if (!pushedThinking) {
        chatStagePush(tab, 'thinking', CHAT_STAGES.thinking.title + '：' + CHAT_STAGES.thinking.desc);
        pushedThinking = true;
      }
      chatAddThinking(tab, group).textContent = ev.text;
    } else if (ev.role === 'tool') {
      const entry = chatStageAddTool(tab, ev.name || 'tool');
      chatStageUpdateToolDesc(entry, ev.name || 'tool', ev.input);
      const card = chatAddToolCard(tab, entry.body, ev.name || 'tool', ev.id);
      chatSetToolInput(card, ev.input);
      if (ev.result != null) chatAttachToolResult(card, ev.result, !!ev.isError);
      else card.querySelector('.chat-tool-status').textContent = '无结果';
    }
  }
  if (events.length) {
    chatSetStage(tab, 'done');
    chatStagePush(tab, 'done', CHAT_STAGES.done.title + '：' + CHAT_STAGES.done.desc);
  }
  tab.blocks.clear();
  tab.toolCards.clear();
  chatScroll(tab, true);
}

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

async function sendChatPrompt(tab) {
  const text = getPromptText().trim();
  if (!text) return;
  setPromptText('');
  await sendChatText(tab, text);
}

async function sendChatText(tab, text) {
  const value = String(text || '').trim();
  if (!value) return;
  if (tab.busy) {
    showToast('请等待回复完成，或按 Esc 中断');
    return;
  }
  tab.busy = true;
  tab.interrupting = false;
  tab.group = null;
  tab.progress = null;
  tab.stderrText = '';
  tab.stderrNote = null;
  clearDone(tab);
  chatAddUser(tab, value);
  tab.group = chatAddGroup(tab);
  chatProgressEnsure(tab).root.classList.remove('hidden');
  chatSetStage(tab, 'thinking');
  chatScroll(tab, true);
  const res = await ipc.chatSend({ id: tab.clientId, cwd: tab.cwd, text: value, sessionId: tab.sessionId });
  if (!res || !res.ok) {
    tab.busy = false;
    markDone(tab);
    chatAddNote(tab, '发送失败：' + ((res && res.error) || '未知错误'));
    return;
  }
  if (res.sessionId) tab.sessionId = res.sessionId;
}

function toChineseYear(str) {
  const numMap = { '0': '〇', '1': '一', '2': '二', '3': '三', '4': '四', '5': '五', '6': '六', '7': '七', '8': '八', '9': '九' };
  return String(str).replace(/\d/g, (m) => numMap[m]);
}

function buildWelcomePage(log) {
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

function buildGreetingPage() {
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

function fitPoemCard(stage) {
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

function rotatePoem() {
  if (!state.poems.length) return;
  state.poemIndex = (state.poemIndex + 1) % state.poems.length;
  document.querySelectorAll('.welcome-stage .poem-card-vertical').forEach((card) => {
    const stage = card.closest('.welcome-stage');
    card.replaceWith(buildWelcomeCard(state.poems[state.poemIndex]));
    requestAnimationFrame(() => fitPoemCard(stage));
  });
}

function refitPoemCards() {
  document.querySelectorAll('.welcome-stage').forEach((stage) => fitPoemCard(stage));
}

function applyPoemFonts() {
  const f = state.poemFonts || {};
  const list = (name) => name ? '"' + name + '", "KaiTi", "STKaiti", serif' : '"KaiTi", "STKaiti", serif';
  const style = document.documentElement.style;
  style.setProperty('--poem-tag-font', list(f.tag));
  style.setProperty('--poem-quote-font', list(f.quote));
  style.setProperty('--poem-title-font', list(f.title));
}

const BUILTIN_POEM_FONTS = [
  ['MaShanZheng', '内置 · 马善政毛笔'],
  ['ZhiMangXing', '内置 · 志莽行书'],
  ['LiuJianMaoCao', '内置 · 刘建毛草'],
  ['LongCang', '内置 · 龙藏体']
];

async function initPoemFontSelects() {
  const fonts = await ipc.listPoemFonts();
  const options = ['<option value="">默认（楷体）</option>']
    .concat(BUILTIN_POEM_FONTS.map(([v, label]) => '<option value="' + v + '">' + label + '</option>'))
    .concat((fonts || []).map((f) => '<option value="' + f + '">' + f + '</option>'));
  [els.poemFontTag, els.poemFontQuote, els.poemFontTitle].forEach((sel) => { sel.innerHTML = options.join(''); });
  syncPoemFontSelects();
}

function syncPoemFontSelects() {
  if (!els.poemFontTag) return;
  els.poemFontTag.value = state.poemFonts.tag || '';
  els.poemFontQuote.value = state.poemFonts.quote || '';
  els.poemFontTitle.value = state.poemFonts.title || '';
}

function bindPoemFontSelect(key) {
  const el = key === 'tag' ? els.poemFontTag : key === 'quote' ? els.poemFontQuote : els.poemFontTitle;
  el.addEventListener('change', async () => {
    state.poemFonts[key] = el.value;
    applyPoemFonts();
    await ipc.saveSettings({ poemFonts: state.poemFonts });
    showToast('欢迎页字体已保存');
  });
}

function createChatTab(cwd) {
  const clientId = ++state.seq;
  const hasOtherChat = state.tabs.some((t) => t.kind === 'chat');
  const pane = document.createElement('div');
  pane.className = 'term-pane chat-pane';
  const log = document.createElement('div');
  log.className = 'chat-log';
  log.appendChild(buildGreetingPage());
  pane.appendChild(log);
  els.terminals.appendChild(pane);
  const target = cwd || state.cwd || undefined;
  const tab = {
    clientId,
    ptyId: null,
    draftHtml: hasOtherChat ? '' : undefined,
    cwd: target || '',
    title: baseName(target),
    pane,
    log,
    kind: 'chat',
    sessionId: null,
    exited: false,
    busy: false,
    done: true,
    idleTimer: null,
    autoScroll: true,
    interrupting: false,
    blocks: new Map(),
    toolCards: new Map(),
    group: null
  };
  log.addEventListener('scroll', () => {
    tab.autoScroll = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  });
  state.tabs.push(tab);
  activateTab(tab);
  renderTabs();
  els.prompt.focus();
  return tab;
}

function closeTab(tab) {
  if (state.peek.tab === tab) closePeek();
  if (tab.kind === 'chat') ipc.chatClose(tab.clientId);
  clearTimeout(tab.idleTimer);
  if (tab.blocks) tab.blocks.clear();
  if (tab.toolCards) tab.toolCards.clear();
  tab.pane.remove();
  const idx = state.tabs.indexOf(tab);
  if (idx >= 0) state.tabs.splice(idx, 1);
  if (state.activeClientId === tab.clientId) {
    const next = state.tabs[Math.min(idx, state.tabs.length - 1)] || null;
    if (next) {
      activateTab(next);
    } else {
      state.activeClientId = null;
      renderTabs();
      renderCurrentHistory();
    }
  } else {
    renderTabs();
  }
}

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

function isImagePath(p) {
  return IMAGE_EXTS.test(String(p || ''));
}

function fileUrl(p) {
  return 'file:///' + encodeURI(String(p).replace(/\\/g, '/'));
}

function getPromptText() {
  let out = '';
  const walk = (node) => {
    if (node.nodeType === 3) {
      out += node.nodeValue;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.classList && node.classList.contains('prompt-thumb')) {
      out += '"' + (node.dataset.path || '') + '"';
      return;
    }
    if (node.tagName === 'BR') {
      out += '\n';
      return;
    }
    const block = node.tagName === 'DIV' || node.tagName === 'P';
    if (block && out && !/\n$/.test(out)) out += '\n';
    for (const c of node.childNodes) walk(c);
  };
  for (const c of els.prompt.childNodes) walk(c);
  return out;
}

function setPromptText(text) {
  els.prompt.textContent = text || '';
}

function promptRange() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!els.prompt.contains(r.startContainer)) return null;
  return r;
}

function insertPromptNode(node) {
  const r = promptRange();
  if (r) {
    r.deleteContents();
    r.insertNode(node);
    r.setStartAfter(node);
    r.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  } else {
    els.prompt.appendChild(node);
    const r2 = document.createRange();
    r2.selectNodeContents(els.prompt);
    r2.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r2);
  }
  els.prompt.focus();
  els.prompt.dispatchEvent(new Event('input', { bubbles: true }));
}

function insertPromptTextNode(text) {
  const r = promptRange();
  let pad = '';
  if (r && r.startContainer.nodeType === 3 && r.startOffset > 0) {
    const t = r.startContainer.nodeValue;
    if (!/\s/.test(t[r.startOffset - 1])) pad = ' ';
  }
  insertPromptNode(document.createTextNode(pad + text));
}

function replacePromptThumb(oldPath, newPath) {
  let hit = false;
  els.prompt.querySelectorAll('.prompt-thumb').forEach((img) => {
    if (pathKey(img.dataset.path) === pathKey(oldPath)) {
      img.dataset.path = newPath;
      img.src = fileUrl(newPath);
      img.title = newPath;
      hit = true;
    }
  });
  return hit;
}

function makePromptThumb(p) {
  const img = document.createElement('img');
  img.className = 'prompt-thumb';
  img.dataset.path = p;
  img.src = fileUrl(p);
  img.title = p;
  img.draggable = false;
  img.addEventListener('error', () => {
    if (!img.parentNode) return;
    img.parentNode.replaceChild(document.createTextNode('"' + p + '"'), img);
    els.prompt.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return img;
}

async function insertText(text) {
  els.prompt.focus();
  const raw = String(text);
  const m = raw.match(/^"(.+)"$/);
  const candidate = m ? m[1] : raw.trim();
  if (candidate && !/\s/.test(candidate) && isImagePath(candidate)) {
    const info = await ipc.probePath(candidate);
    if (info && info.exists && info.isImage) {
      insertPromptNode(makePromptThumb(candidate));
      return;
    }
  }
  insertPromptTextNode(raw);
}

async function sendPrompt() {
  let tab = activeTab();
  if (tab && tab.kind !== 'chat') return;
  if (!tab) tab = createChatTab(state.browsePath || state.cwd);
  await sendChatPrompt(tab);
}

function projectKeyOf(cwd) {
  return String(cwd || '').replace(/[^a-zA-Z0-9]/g, '-');
}

function fmtSessionTime(ms) {
  const d = new Date(ms);
  const diff = (Date.now() - ms) / 1000;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function renderSessionList(container, items, showDir, emptyText) {
  container.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = emptyText || '暂无对话';
    container.appendChild(empty);
    return;
  }
  for (const s of items) {
    const li = document.createElement('li');
    li.className = 'session-item';
    const icon = document.createElement('span');
    icon.className = 'session-icon';
    icon.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 8c0 2.8-2.5 5-5.5 5-.8 0-1.6-.15-2.3-.42L2.5 13.5l.9-2.5A4.7 4.7 0 0 1 2.5 8c0-2.8 2.5-5 5.5-5s5.5 2.2 5.5 5z"></path></svg>';
    const main = document.createElement('div');
    main.className = 'session-main';
    const t = document.createElement('div');
    t.className = 'session-title';
    t.textContent = s.title;
    t.title = s.title;
    const m = document.createElement('div');
    m.className = 'session-meta';
    const time = document.createElement('span');
    time.className = 'session-time';
    time.textContent = fmtSessionTime(s.mtime);
    m.appendChild(time);
    if (showDir && s.cwd) {
      const dir = document.createElement('span');
      dir.className = 'session-dir';
      dir.textContent = baseName(s.cwd);
      dir.title = s.cwd;
      m.appendChild(dir);
    }
    main.append(t, m);
    li.append(icon, main);
    li.addEventListener('click', () => openSessionTab(s));
    li.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu([{ label: '删除', run: () => deleteSession(s) }], e.clientX, e.clientY);
    });
    container.appendChild(li);
  }
}

async function deleteSession(s) {
  if (!window.confirm('确定删除对话「' + s.title + '」？将移入回收站。')) return;
  const res = await ipc.sessionDelete({ key: s.key, id: s.id });
  if (!res || !res.ok) {
    showToast('删除失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  state.sessions = state.sessions.filter((x) => !(x.key === s.key && x.id === s.id));
  renderGlobalHistory();
  renderCurrentHistory();
  showToast('已删除');
}

async function openSessionTab(s) {
  const existing = state.tabs.find((t) => t.kind === 'chat' && t.sessionId === s.id);
  if (existing) {
    activateTab(existing);
    return;
  }
  const tab = createChatTab(s.cwd || state.cwd);
  tab.sessionId = s.id;
  if (s.title && s.title !== '对话') {
    tab.title = s.title.slice(0, 18);
    renderTabs();
  }
  const events = await ipc.sessionHistory({ key: s.key, id: s.id });
  chatRenderHistory(tab, events || []);
}

function clearPickedPath() {
  state.picked = null;
}

function pathKey(p) {
  return String(p || '').toLowerCase().replace(/\//g, '\\').replace(/\\+$/, '');
}

function renderCurrentHistory() {
  let target = '';
  if (state.picked && state.picked.dir) {
    target = /^[A-Za-z]:$/.test(state.picked.dir) ? state.picked.dir + '\\' : state.picked.dir;
  } else {
    const tab = activeTab();
    target = (tab && tab.cwd) || state.browsePath || '';
  }
  if (!target) {
    state.currentTarget = '';
    els.currentCwd.textContent = '请选择文件夹';
    els.currentCount.textContent = '0';
    renderSessionList(els.currentHistory, [], false);
    return;
  }
  state.currentTarget = target;
  els.currentCwd.textContent = target;
  const key = projectKeyOf(target);
  const q = (els.currentSearch.value || '').trim().toLowerCase();
  let items = state.sessions.filter((s) => s.key === key);
  if (q) items = items.filter((s) => String(s.title || '').toLowerCase().includes(q));
  els.currentCount.textContent = String(items.length);
  renderSessionList(els.currentHistory, items, false, q ? '无匹配对话' : '暂无对话');
}

function renderGlobalHistory() {
  const q = (els.globalSearch.value || '').trim().toLowerCase();
  let items = state.sessions;
  if (q) {
    items = items.filter((s) => String(s.title || '').toLowerCase().includes(q) || String(s.cwd || '').toLowerCase().includes(q));
  }
  els.globalCount.textContent = String(items.length);
  renderSessionList(els.globalHistory, items.slice(0, 120), true, q ? '无匹配对话' : '暂无对话');
}

async function loadHistory() {
  const data = await ipc.historyList();
  state.cwd = data.cwd;
  state.sessions = data.sessions || [];
  renderGlobalHistory();
  renderCurrentHistory();
}

function collectExpandedPaths(nodes, out) {
  for (const node of nodes) {
    if (node.isFile) continue;
    if (node.expanded) out.add(pathKey(node.path));
    if (node.children) collectExpandedPaths(node.children, out);
  }
}

async function reloadTreeNodes(nodes, expanded) {
  for (const node of nodes) {
    if (node.isFile) continue;
    if (!expanded.has(pathKey(node.path))) {
      node.expanded = false;
      node.children = null;
      continue;
    }
    node.expanded = true;
    try {
      await loadChildren(node);
    } catch (err) {
      node.expanded = false;
      node.children = null;
      continue;
    }
    if (node.children) await reloadTreeNodes(node.children, expanded);
  }
}

async function refreshAllPanels() {
  const browseExpanded = new Set();
  collectExpandedPaths(state.browseTree, browseExpanded);
  const favExpanded = new Set();
  collectExpandedPaths(state.favTree, favExpanded);
  await Promise.all([
    reloadTreeNodes(state.browseTree, browseExpanded),
    reloadTreeNodes(state.favTree, favExpanded),
    loadHistory()
  ]);
  renderBrowse();
  showToast('已刷新');
}


function isDrive(p) {
  return /^[A-Za-z]:\\?$/.test(p);
}

function folderDir(p) {
  return isDrive(p) ? p.replace(/\\?$/, '\\') : p;
}

function browseNode(name, dirPath, isFile) {
  return { name, path: dirPath, children: null, expanded: false, isFile: !!isFile };
}

function findBrowseNode(nodes, dirPath) {
  const key = pathKey(dirPath);
  for (const node of nodes) {
    if (pathKey(node.path) === key) return node;
    if (node.children) {
      const hit = findBrowseNode(node.children, dirPath);
      if (hit) return hit;
    }
  }
  return null;
}

async function loadChildren(node) {
  const data = await ipc.listDir(node.path);
  node.children = data.dirs
    .map((d) => browseNode(d.name, d.path))
    .concat((data.files || []).map((f) => browseNode(f.name, f.path, true)));
}

async function toggleNodeRow(node, btn, li, depth) {
  let next = li.nextElementSibling;
  while (next && Number(next.dataset.depth) > depth) {
    const row = next;
    next = next.nextElementSibling;
    row.remove();
  }
  const arrow = btn.querySelector('.browse-arrow');
  if (node.expanded && !node.children) {
    try {
      await loadChildren(node);
    } catch (err) {
      node.expanded = false;
      arrow.textContent = '▸';
      showToast('目录读取失败: ' + err.message);
      return;
    }
    if (!node.expanded) return;
  }
  arrow.textContent = node.expanded ? '▾' : '▸';
  if (node.expanded && node.children) {
    const frag = document.createDocumentFragment();
    renderBrowseNodes(node.children, depth + 1, frag);
    li.after(frag);
  }
  markRowSelected(node, btn);
}

function markRowSelected(node, btn) {
  els.browseList.querySelectorAll('.browse-item.selected').forEach((el) => el.classList.remove('selected'));
  els.favList.querySelectorAll('.browse-item.selected').forEach((el) => el.classList.remove('selected'));
  btn.classList.add('selected');
  state.selectedPath = node.isFile ? node.path : '';
  if (!node.isFile) {
    state.browsePath = node.path;
    renderBrowsePath();
    renderCurrentHistory();
  }
}

let browseClickTimer = null;
let favDragKey = null;

function appendBrowseRow(node, depth, container) {
  const li = document.createElement('li');
  li.dataset.depth = depth;
  const btn = document.createElement(node.renaming ? 'div' : 'button');
  const selected = pathKey(node.path) === pathKey(state.selectedPath || state.browsePath);
  btn.className = 'browse-item' + (selected ? ' selected' : '');
  btn.style.paddingLeft = 4 + depth * 10 + 'px';
  btn.title = node.path;
  const arrow = document.createElement('span');
  arrow.className = 'browse-arrow';
  arrow.textContent = node.expanded ? '▾' : '▸';
  const icon = document.createElement('span');
  icon.className = 'browse-icon';
  if (node.isFile) {
    arrow.textContent = '';
    icon.textContent = '📄';
  } else if (isDrive(node.path)) {
    icon.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><rect x="1.5" y="4" width="13" height="8" rx="2"></rect><path d="M4.5 6.5h.01M6.5 6.5h5M4.5 9.5h7"></path></svg>';
  } else {
    icon.textContent = '📁';
  }
  const label = document.createElement('span');
  label.textContent = node.name;
  btn.append(arrow, icon, label);
  let renameInput = null;
  if (node.renaming) {
    renameInput = document.createElement('input');
    renameInput.className = 'browse-rename';
    renameInput.type = 'text';
    renameInput.spellcheck = false;
    renameInput.value = node.name;
    btn.replaceChild(renameInput, label);
    renameInput.addEventListener('click', (e) => e.stopPropagation());
    renameInput.addEventListener('contextmenu', (e) => e.stopPropagation());
    renameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitRenameNode(node, renameInput.value);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelRenameNode(node);
      }
    });
    renameInput.addEventListener('blur', () => {
      if (node.renaming) commitRenameNode(node, renameInput.value);
    });
  } else {
    btn.addEventListener('click', () => {
      clearTimeout(browseClickTimer);
      if (node.isFile) {
        markRowSelected(node, btn);
        browseClickTimer = setTimeout(() => insertPromptText(node.path), 220);
      } else {
        node.expanded = !node.expanded;
        toggleNodeRow(node, btn, li, depth);
      }
    });
    btn.addEventListener('dblclick', (e) => {
      e.preventDefault();
      clearTimeout(browseClickTimer);
      markRowSelected(node, btn);
      openBrowseNode(node);
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      markRowSelected(node, btn);
      const items = fileMenuItems(node);
      if (node.favRoot) {
        items.push({ sep: true });
        items.push({ label: '移除收藏', run: () => removeFavorite(node.path) });
      }
      showContextMenu(items, e.clientX, e.clientY);
    });
  }
  li.appendChild(btn);
  if (node.favRoot) {
    li.draggable = true;
    li.classList.add('fav-row');
    li.addEventListener('dragstart', (e) => {
      favDragKey = pathKey(node.path);
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', node.path);
    });
    li.addEventListener('dragend', () => {
      favDragKey = null;
      li.classList.remove('dragging');
      els.favList.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });
    li.addEventListener('dragover', (e) => {
      if (!favDragKey || favDragKey === pathKey(node.path)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      li.classList.add('drag-over');
    });
    li.addEventListener('dragleave', () => li.classList.remove('drag-over'));
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      li.classList.remove('drag-over');
      if (favDragKey) reorderFavorite(favDragKey, pathKey(node.path));
    });
  }
  (container || els.browseList).appendChild(li);
  if (renameInput) {
    renameInput.focus();
    const dot = node.isFile ? node.name.lastIndexOf('.') : -1;
    renameInput.setSelectionRange(0, dot > 0 ? dot : node.name.length);
  }
}

function renderBrowseNodes(nodes, depth, container) {
  for (const node of nodes) {
    appendBrowseRow(node, depth, container);
    if (node.expanded && node.children) renderBrowseNodes(node.children, depth + 1, container);
  }
}

function renderFavNodes(nodes, depth) {
  for (const node of nodes) {
    appendBrowseRow(node, depth, els.favList);
    if (node.expanded && node.children) renderFavNodes(node.children, depth + 1);
  }
}

function renderBrowsePath() {
  els.browsePath.innerHTML = '';
  els.browsePath.title = '单击编辑路径（Enter 确认，Esc 取消）';
  els.browsePath.onclick = () => {
    if (!state.browseEditing) startBrowseEdit();
  };
  if (state.browseEditing) {
    const input = document.createElement('input');
    input.className = 'crumb-input';
    input.type = 'text';
    input.spellcheck = false;
    input.value = state.browsePath || '';
    els.browsePath.appendChild(input);
    input.focus();
    input.select();
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const target = input.value.trim().replace(/^["']+|["']+$/g, '');
        state.browseEditing = false;
        renderBrowsePath();
        if (target) navigateBrowse(target);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        state.browseEditing = false;
        renderBrowsePath();
      }
    });
    input.addEventListener('blur', () => {
      if (!state.browseEditing) return;
      state.browseEditing = false;
      renderBrowsePath();
    });
    return;
  }
  if (!state.browsePath) {
    return;
  }
  const full = document.createElement('span');
  full.className = 'browse-full';
  full.textContent = state.browsePath;
  full.title = state.browsePath;
  els.browsePath.appendChild(full);
}

function startBrowseEdit() {
  state.browseEditing = true;
  renderBrowsePath();
}

async function navigateBrowse(dirPath) {
  const target = folderDir(dirPath);
  const parts = target.split(/[\\/]+/).filter(Boolean);
  let level = state.browseTree;
  let current = '';
  try {
    for (let i = 0; i < parts.length; i++) {
      current = i === 0 ? parts[0] + '\\' : current.replace(/\\+$/, '') + '\\' + parts[i];
      const key = pathKey(current);
      const node = level.find((n) => pathKey(n.path) === key);
      if (!node) {
        showToast('路径不存在或无法访问: ' + current);
        return;
      }
      node.expanded = true;
      if (!node.children) await loadChildren(node);
      level = node.children;
    }
  } catch (err) {
    showToast('目录读取失败: ' + err.message);
    return;
  }
  state.browsePath = target;
  state.selectedPath = '';
  renderBrowse();
  renderCurrentHistory();
}

async function insertPromptText(text) {
  const raw = String(text || '').trim();
  if (isImagePath(raw)) {
    const info = await ipc.probePath(raw);
    if (info && info.exists && info.isImage) {
      els.prompt.focus();
      insertPromptNode(makePromptThumb(raw));
      return;
    }
  }
  els.prompt.focus();
  insertPromptTextNode(raw);
}

function renderBrowse() {
  renderBrowsePath();
  els.browseList.innerHTML = '';
  renderBrowseNodes(state.browseTree, 0);
  renderFavorites();
}

async function loadDrivesRoot() {
  try {
    const data = await ipc.listDir(state.cwd);
    state.browseTree = data.drives.map((d) => browseNode(d, d));
    state.browsePath = '';
    state.selectedPath = '';
    renderBrowse();
    renderCurrentHistory();
  } catch (err) {
    showToast('目录读取失败: ' + err.message);
  }
}

function syncFavTree() {
  const nodes = [];
  for (const dir of state.favorites) {
    const key = pathKey(dir);
    let node = state.favTree.find((n) => pathKey(n.path) === key);
    if (!node) node = browseNode(baseName(dir), dir);
    node.favRoot = true;
    nodes.push(node);
  }
  state.favTree = nodes;
}

function renderFavorites() {
  els.favList.innerHTML = '';
  syncFavTree();
  if (!state.favTree.length) {
    const empty = document.createElement('li');
    empty.className = 'fav-empty';
    empty.textContent = '暂无收藏';
    els.favList.appendChild(empty);
    return;
  }
  renderFavNodes(state.favTree, 0);
}

function reorderFavorite(fromKey, toKey) {
  const from = state.favorites.findIndex((p) => pathKey(p) === fromKey);
  const to = state.favorites.findIndex((p) => pathKey(p) === toKey);
  if (from < 0 || to < 0 || from === to) return;
  const moved = state.favorites.splice(from, 1)[0];
  state.favorites.splice(to, 0, moved);
  persistFavorites();
  renderFavorites();
}

function persistFavorites() {
  ipc.saveSettings({ favorites: state.favorites });
}

function addFavoriteDir(dir) {
  if (!dir) {
    showToast('请先选择文件夹');
    return;
  }
  if (state.favorites.some((p) => pathKey(p) === pathKey(dir))) {
    showToast('已在收藏夹中');
    return;
  }
  state.favorites.push(dir);
  persistFavorites();
  renderFavorites();
  showToast('已加入收藏夹');
}

function removeFavorite(dir) {
  state.favorites = state.favorites.filter((p) => pathKey(p) !== pathKey(dir));
  persistFavorites();
  renderFavorites();
}

const FAV_MIN_HEIGHT = 30;
const FAV_MIN_LIST = 60;
let favRatio = 0.2;

function favoritesPairHeight() {
  return els.favorites.offsetHeight + els.browseList.offsetHeight;
}

function setFavoritesHeight(height, animate) {
  if (!animate) els.favorites.classList.add('no-anim');
  els.favorites.style.height = Math.round(height) + 'px';
  if (!animate) {
    void els.favorites.offsetHeight;
    els.favorites.classList.remove('no-anim');
  }
}

function applyFavoritesRatio(animate) {
  const pair = favoritesPairHeight();
  if (pair <= FAV_MIN_HEIGHT + FAV_MIN_LIST) return;
  const max = pair - FAV_MIN_LIST;
  setFavoritesHeight(Math.min(max, Math.max(FAV_MIN_HEIGHT, pair * favRatio)), animate);
}

function setFavoritesRatio(ratio) {
  const next = Math.min(0.92, Math.max(0.08, ratio));
  if (Math.abs(next - favRatio) < 0.001) return;
  favRatio = next;
  applyFavoritesRatio(true);
  ipc.saveSettings({ favRatio: favRatio });
}

function initFavoritesRatio(settings) {
  const saved = Number(settings.favRatio);
  favRatio = Number.isFinite(saved) && saved > 0 && saved < 1 ? saved : 0.2;
  applyFavoritesRatio(false);
}

els.favorites.addEventListener('click', () => setFavoritesRatio(0.8));
els.browseList.addEventListener('click', () => setFavoritesRatio(0.2));

(function bindFavoritesResize() {
  const handle = els.resizerFavorites;
  let dragging = false;
  let startY = 0;
  let baseHeight = 0;
  let pair = 0;
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    startY = e.clientY;
    baseHeight = els.favorites.offsetHeight;
    pair = favoritesPairHeight();
    els.favorites.classList.add('no-anim');
    document.body.classList.add('resizing');
    document.body.style.cursor = 'row-resize';
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const max = Math.max(FAV_MIN_HEIGHT, pair - FAV_MIN_LIST);
    const height = Math.min(max, Math.max(FAV_MIN_HEIGHT, baseHeight + e.clientY - startY));
    els.favorites.style.height = Math.round(height) + 'px';
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    els.favorites.classList.remove('no-anim');
    document.body.classList.remove('resizing');
    document.body.style.cursor = '';
    const total = favoritesPairHeight();
    if (total > 0) {
      favRatio = Math.min(0.92, Math.max(0.08, els.favorites.offsetHeight / total));
      ipc.saveSettings({ favRatio: favRatio });
    }
  });
})();

let skillDetailTimer = null;

function hideSkillDetail() {
  clearTimeout(skillDetailTimer);
  skillDetailTimer = null;
  els.skillDetail.classList.add('hidden');
}

function showSkillDetail(btn, detail) {
  clearTimeout(skillDetailTimer);
  skillDetailTimer = null;
  els.skillDetail.innerHTML = detail ? renderMarkdown(detail) : '<p>暂无功能详情</p>';
  els.skillDetail.classList.remove('hidden');
  els.skillDetail.onmouseenter = () => {
    clearTimeout(skillDetailTimer);
    skillDetailTimer = null;
  };
  els.skillDetail.onmouseleave = hideSkillDetail;
  const menu = els.ctxMenu.getBoundingClientRect();
  const item = btn.getBoundingClientRect();
  const w = els.skillDetail.offsetWidth;
  const h = els.skillDetail.offsetHeight;
  let left = menu.right + 6;
  if (left + w > window.innerWidth - 4) left = menu.left - w - 6;
  left = Math.max(4, Math.min(left, window.innerWidth - w - 4));
  const top = Math.max(4, Math.min(item.top, window.innerHeight - h - 4));
  els.skillDetail.style.left = left + 'px';
  els.skillDetail.style.top = top + 'px';
}

function showContextMenu(items, x, y, up, width, height, className) {
  hideQuickFolder();
  hideSkillDetail();
  els.ctxMenu.className = 'hidden' + (className ? ' ' + className : '');
  els.ctxMenu.innerHTML = '';
  els.ctxMenu.style.width = width ? width + 'px' : '';
  els.ctxMenu.style.height = height ? height + 'px' : '';
  for (const item of items) {
    if (item.sep) {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      els.ctxMenu.appendChild(sep);
      continue;
    }
    const btn = document.createElement('button');
    btn.textContent = item.label;
    if (item.active) btn.classList.add('active');
    if (item.desc) {
      const desc = document.createElement('span');
      desc.className = 'ctx-desc';
      desc.textContent = item.desc;
      btn.appendChild(desc);
    }
    if (item.detail !== undefined) {
      btn.addEventListener('mouseenter', () => showSkillDetail(btn, item.detail));
      btn.addEventListener('mouseleave', () => {
        skillDetailTimer = setTimeout(hideSkillDetail, 120);
      });
    }
    btn.addEventListener('click', () => {
      hideContextMenu();
      item.run();
    });
    els.ctxMenu.appendChild(btn);
  }
  els.ctxMenu.classList.remove('hidden');
  els.ctxMenu.scrollTop = 0;
  const rect = els.ctxMenu.getBoundingClientRect();
  const left = Math.max(4, Math.min(x, window.innerWidth - rect.width - 4));
  const top = up ? Math.max(4, y - rect.height) : Math.max(4, Math.min(y, window.innerHeight - rect.height - 4));
  els.ctxMenu.style.left = left + 'px';
  els.ctxMenu.style.top = top + 'px';
}

function hideContextMenu() {
  hideSkillDetail();
  els.ctxMenu.classList.add('hidden');
}

function folderMenuItems(node) {
  const target = folderDir(node.path);
  const items = [
    { label: 'Claude CLI', run: () => openClaudeWt(target, false) },
    { label: '管理员身份打开', run: () => openClaudeWt(target, true) },
    { label: '发送路径', run: () => insertPromptText(target) },
    { sep: true },
    { label: '文件管理器打开', run: () => openWith(target, 'explorer') },
    { label: 'VScode打开', run: () => openWith(target, 'vscode') },
    { label: 'IDEA打开', run: () => openWith(target, 'idea') },
    { sep: true },
    { label: '新建文件夹', run: () => createChildNode(node, false) }
  ];
  if (!isDrive(target)) {
    items.push({ label: '添加到收藏夹', run: () => addFavoriteDir(target) });
    items.push({ label: '重命名', run: () => startRenameNode(node) });
    items.push({ label: '删除', run: () => deleteNode(node) });
  }
  return items;
}

function fileMenuItems(node) {
  if (!node.isFile) return folderMenuItems(node);
  const target = node.path;
  return [
    { label: 'txt打开', run: () => openWith(target, 'notepad') },
    { label: 'Typora打开', run: () => openWith(target, 'typora') },
    { label: 'VScode打开', run: () => openWith(target, 'vscode') },
    { label: 'IDEA打开', run: () => openWith(target, 'idea') },
    { label: '文件管理器打开', run: () => openWith(target, 'explorer') },
    { sep: true },
    { label: '新建文件', run: () => createFileNear(node) },
    { label: '重命名', run: () => startRenameNode(node) },
    { label: '删除', run: () => deleteNode(node) }
  ];
}

async function openClaudeWt(dir, admin) {
  const res = await ipc.openClaudeWt(dir, admin);
  if (!res || !res.ok) showToast((admin ? '管理员身份打开失败: ' : '打开 Claude CLI 失败: ') + ((res && res.error) || '未知错误'));
}

function openBrowseNode(node) {
  if (!node.isFile) {
    createChatTab(folderDir(node.path));
    return;
  }
  if (/\.(md|markdown|mdown)$/i.test(node.path) || /\.(png|jpe?g|gif|bmp|webp|svg|ico)$/i.test(node.path)) {
    openFileTab(node.path);
    return;
  }
  openWith(node.path, 'default');
}

async function createChildNode(node, isFile) {
  try {
    if (!node.expanded) node.expanded = true;
    if (!node.children) await loadChildren(node);
    const child = browseNode(isFile ? '新建文件.txt' : '新建文件夹', '', isFile);
    child.renaming = true;
    child.isNew = true;
    child.parentDir = node.path;
    node.children.unshift(child);
    state.browsePath = node.path;
    state.selectedPath = '';
    renderBrowse();
  } catch (err) {
    showToast('目录读取失败: ' + err.message);
  }
}

function createFileNear(node) {
  const parent = findBrowseNode(state.browseTree, parentDirOf(node.path));
  if (!parent) {
    showToast('未找到所在文件夹');
    return;
  }
  createChildNode(parent, true);
}

function removeBrowseNode(node) {
  const strip = (list) => {
    const index = list.indexOf(node);
    if (index >= 0) {
      list.splice(index, 1);
      return true;
    }
    for (const item of list) {
      if (item.children && strip(item.children)) return true;
    }
    return false;
  };
  strip(state.browseTree);
}

function cancelRenameNode(node) {
  node.renaming = false;
  if (node.isNew) removeBrowseNode(node);
  renderBrowse();
}

async function openWith(target, app) {
  const res = await ipc.openWith(target, app);
  if (!res || !res.ok) showToast('打开失败: ' + ((res && res.error) || '未知错误'));
}

let imgPreviewEl = null;
function showImagePreview(file) {
  if (!imgPreviewEl) {
    imgPreviewEl = document.createElement('div');
    imgPreviewEl.id = 'img-preview';
    imgPreviewEl.className = 'hidden';
    imgPreviewEl.tabIndex = -1;
    const img = document.createElement('img');
    const cap = document.createElement('div');
    cap.className = 'img-preview-path';
    imgPreviewEl.append(img, cap);
    imgPreviewEl.addEventListener('click', hideImagePreview);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !imgPreviewEl.classList.contains('hidden')) {
        e.preventDefault();
        hideImagePreview();
      }
    }, true);
    document.body.appendChild(imgPreviewEl);
  }
  imgPreviewEl.querySelector('img').src = fileUrl(file);
  imgPreviewEl.querySelector('.img-preview-path').textContent = file;
  imgPreviewEl.classList.remove('hidden');
  imgPreviewEl.focus();
}
function hideImagePreview() {
  if (!imgPreviewEl) return;
  imgPreviewEl.classList.add('hidden');
  els.prompt.focus();
}

function parentDirOf(p) {
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] + '\\';
  return parts.slice(0, -1).join('\\');
}

function startRenameNode(node) {
  node.renaming = true;
  renderBrowse();
}

async function commitRenameNode(node, value) {
  const name = String(value || '').trim();
  if (node.isNew) {
    node.renaming = false;
    if (!name) {
      removeBrowseNode(node);
      renderBrowse();
      return;
    }
    const res = node.isFile ? await ipc.createFile(node.parentDir, name) : await ipc.createDir(node.parentDir, name);
    if (!res || !res.ok) {
      showToast('新建失败: ' + ((res && res.error) || '未知错误'));
      removeBrowseNode(node);
      renderBrowse();
      return;
    }
    node.isNew = false;
    node.path = res.path;
    node.name = res.name || baseName(res.path);
    renderBrowse();
    showToast(node.isFile ? '已新建文件' : '已新建文件夹');
    return;
  }
  node.renaming = false;
  if (!name || name === node.name) {
    renderBrowse();
    return;
  }
  const res = await ipc.renameFile(node.path, name);
  if (!res || !res.ok) {
    showToast('重命名失败: ' + ((res && res.error) || '未知错误'));
    renderBrowse();
    return;
  }
  const oldPath = node.path;
  if (node.favRoot) {
    state.favorites = state.favorites.map((p) => (pathKey(p) === pathKey(oldPath) ? res.path : p));
    persistFavorites();
  }
  node.path = res.path;
  node.name = baseName(res.path);
  node.children = null;
  if (pathKey(state.browsePath) === pathKey(oldPath)) state.browsePath = res.path;
  if (pathKey(state.selectedPath) === pathKey(oldPath)) state.selectedPath = res.path;
  if (node.expanded) {
    try {
      await loadChildren(node);
    } catch (err) {}
  }
  renderBrowse();
  renderCurrentHistory();
  showToast('已重命名');
}

async function deleteNode(node) {
  const kind = node.isFile ? '文件' : '文件夹';
  if (!window.confirm('确定删除' + kind + '「' + node.name + '」？将移入回收站。')) return;
  const res = await ipc.deleteFile(node.path);
  if (!res || !res.ok) {
    showToast('删除失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  const parentPath = parentDirOf(node.path);
  if (node.favRoot) {
    state.favorites = state.favorites.filter((p) => pathKey(p) !== pathKey(node.path));
    persistFavorites();
  }
  const parentNode = findBrowseNode(state.browseTree, parentPath);
  if (parentNode) parentNode.children = null;
  const favParent = findBrowseNode(state.favTree, parentPath);
  if (favParent) {
    favParent.children = null;
    if (favParent.expanded) {
      try {
        await loadChildren(favParent);
      } catch (err) {}
    }
  }
  await navigateBrowse(parentPath);
  showToast('已移入回收站');
}

async function openFileTab(filePath) {
  const existing = state.tabs.find((t) => t.kind === 'file' && pathKey(t.filePath) === pathKey(filePath));
  if (existing) {
    activateTab(existing);
    return;
  }
  if (/\.(md|markdown|mdown)$/i.test(filePath)) {
    await openMdTab(filePath);
    return;
  }
  const res = await ipc.readFile(filePath);
  if (!res || !res.ok) {
    showToast('文件读取失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  const pane = document.createElement('div');
  pane.className = 'term-pane file-pane';
  const toolbar = document.createElement('div');
  toolbar.className = 'file-toolbar';
  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = baseName(filePath);
  name.title = filePath;
  toolbar.appendChild(name);
  const body = document.createElement('div');
  body.className = 'file-body';
  let annoView = null;
  if (res.kind === 'image') {
    const view = { scale: 1, rotate: 0, tool: null, color: '#e03131', ops: [], draft: null, dirty: false, savedPath: null, selected: null, drag: null };
    annoView = view;
    const tools = document.createElement('span');
    tools.className = 'file-tools';
    const stage = document.createElement('div');
    stage.className = 'file-stage';
    const img = document.createElement('img');
    img.className = 'file-img';
    img.draggable = false;
    img.src = 'data:' + res.mime + ';base64,' + res.data;
    const canvas = document.createElement('canvas');
    stage.append(img, canvas);
    const zoomLabel = document.createElement('span');
    zoomLabel.className = 'file-zoom';
    const apply = () => {
      stage.style.transform = 'scale(' + view.scale + ') rotate(' + view.rotate + 'deg)';
      zoomLabel.textContent = Math.round(view.scale * 100) + '%';
    };
    const fitView = () => {
      if (!img.naturalWidth || !body.clientWidth || !body.clientHeight) return;
      view.scale = Math.min(1, (body.clientWidth - 16) / img.naturalWidth, (body.clientHeight - 16) / img.naturalHeight);
      apply();
    };
    img.addEventListener('load', () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      img.style.width = img.naturalWidth + 'px';
      img.style.height = img.naturalHeight + 'px';
      fitView();
    });
    const lineWidth = () => Math.max(2, Math.round(canvas.width / 500));
    const fontSize = () => Math.max(16, Math.round(canvas.width / 40));
    const drawOp = (c, op) => {
      c.lineWidth = lineWidth();
      c.strokeStyle = op.color;
      c.fillStyle = op.color;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const ps = op.points || [];
      if (op.tool === 'pen') {
        c.beginPath();
        ps.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
        c.stroke();
      } else if (op.tool === 'rect') {
        c.strokeRect(Math.min(ps[0].x, ps[1].x), Math.min(ps[0].y, ps[1].y), Math.abs(ps[1].x - ps[0].x), Math.abs(ps[1].y - ps[0].y));
      } else if (op.tool === 'arrow') {
        const a = ps[0];
        const b = ps[1];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const head = Math.max(10, lineWidth() * 5);
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - head * Math.cos(ang - Math.PI / 7), b.y - head * Math.sin(ang - Math.PI / 7));
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - head * Math.cos(ang + Math.PI / 7), b.y - head * Math.sin(ang + Math.PI / 7));
        c.stroke();
      } else if (op.tool === 'text') {
        c.font = 'bold ' + fontSize() + 'px "Microsoft YaHei", sans-serif';
        c.fillText(op.text, op.x, op.y);
      }
    };
    const opBBox = (op) => {
      if (op.tool === 'text') {
        const c = canvas.getContext('2d');
        c.font = 'bold ' + fontSize() + 'px "Microsoft YaHei", sans-serif';
        return { x: op.x, y: op.y - fontSize() * 0.8, w: Math.max(8, c.measureText(op.text).width), h: fontSize() };
      }
      const xs = op.points.map((q) => q.x);
      const ys = op.points.map((q) => q.y);
      const x = Math.min.apply(null, xs);
      const y = Math.min.apply(null, ys);
      return { x, y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
    };
    const hitOp = (p) => {
      const m = 6 / (view.scale || 1);
      for (let i = view.ops.length - 1; i >= 0; i--) {
        const b = opBBox(view.ops[i]);
        if (p.x >= b.x - m && p.x <= b.x + b.w + m && p.y >= b.y - m && p.y <= b.y + b.h + m) return i;
      }
      return null;
    };
    const redraw = () => {
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (const op of view.ops) drawOp(c, op);
      if (view.draft) drawOp(c, view.draft);
      if (view.selected != null && view.ops[view.selected]) {
        const b = opBBox(view.ops[view.selected]);
        c.save();
        c.strokeStyle = '#5b5bd6';
        c.setLineDash([6, 4]);
        c.lineWidth = 1;
        c.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        c.restore();
      }
    };
    view.redraw = redraw;
    const stagePoint = (e) => {
      const r = canvas.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const rad = (view.rotate * Math.PI) / 180;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      return {
        x: (dx * Math.cos(rad) + dy * Math.sin(rad)) / view.scale + canvas.width / 2,
        y: (-dx * Math.sin(rad) + dy * Math.cos(rad)) / view.scale + canvas.height / 2
      };
    };
    stage.addEventListener('pointerdown', (e) => {
      if (!view.tool || !canvas.width || e.target.tagName === 'INPUT') return;
      e.preventDefault();
      const p = stagePoint(e);
      if (view.tool === 'select') {
        const idx = hitOp(p);
        view.selected = idx;
        redraw();
        if (idx != null) {
          const op = view.ops[idx];
          view.drag = {
            start: p,
            op,
            base: op.points ? op.points.map((q) => ({ x: q.x, y: q.y })) : { x: op.x, y: op.y }
          };
          try {
            stage.setPointerCapture(e.pointerId);
          } catch (err) {}
        }
        return;
      }
      if (view.tool === 'text') {
        if (stage.querySelector('.anno-text')) return;
        const input = document.createElement('input');
        input.className = 'anno-text';
        input.placeholder = '输入文字，回车确认';
        input.style.left = p.x + 'px';
        input.style.top = p.y - fontSize() + 'px';
        input.style.fontSize = fontSize() + 'px';
        const commit = () => {
          const text = input.value.trim();
          input.remove();
          if (text) {
            view.ops.push({ tool: 'text', color: view.color, x: p.x, y: p.y, text });
            view.dirty = true;
            redraw();
          }
        };
        input.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Enter') {
            ev.preventDefault();
            commit();
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            input.value = '';
            commit();
          }
        });
        input.addEventListener('blur', commit);
        stage.appendChild(input);
        input.focus();
        return;
      }
      view.draft = { tool: view.tool, color: view.color, points: [p, p] };
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (err) {}
    });
    stage.addEventListener('pointermove', (e) => {
      if (view.drag) {
        const p = stagePoint(e);
        const dx = p.x - view.drag.start.x;
        const dy = p.y - view.drag.start.y;
        const op = view.drag.op;
        if (op.points) op.points = view.drag.base.map((q) => ({ x: q.x + dx, y: q.y + dy }));
        else {
          op.x = view.drag.base.x + dx;
          op.y = view.drag.base.y + dy;
        }
        redraw();
        return;
      }
      if (!view.draft) return;
      const p = stagePoint(e);
      if (view.draft.tool === 'pen') view.draft.points.push(p);
      else view.draft.points[1] = p;
      redraw();
    });
    const endDraft = (e) => {
      if (view.drag) {
        view.drag = null;
        view.dirty = true;
        return;
      }
      if (!view.draft) return;
      const d = view.draft;
      view.draft = null;
      if (e && d.tool !== 'pen') {
        try {
          d.points[1] = stagePoint(e);
        } catch (err) {}
      }
      const a = d.points[0];
      const b = d.points[d.points.length - 1];
      if (d.tool === 'pen' ? d.points.length > 1 : Math.hypot(b.x - a.x, b.y - a.y) >= 3) {
        view.ops.push(d);
        view.dirty = true;
      }
      redraw();
    };
    stage.addEventListener('pointerup', endDraft);
    stage.addEventListener('pointercancel', endDraft);
    const tool = (label, title, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', fn);
      tools.appendChild(b);
      return b;
    };
    const toolBtns = {};
    const setTool = (t) => {
      view.tool = view.tool === t ? null : t;
      view.selected = null;
      view.drag = null;
      stage.classList.toggle('annotate', !!view.tool);
      for (const key of Object.keys(toolBtns)) toolBtns[key].classList.toggle('active', view.tool === key);
      redraw();
    };
    toolBtns.select = tool('选择', '选中批注对象后可拖动；Delete 键或删除按钮删除', () => setTool('select'));
    toolBtns.pen = tool('画笔', '自由划线批注', () => setTool('pen'));
    toolBtns.rect = tool('矩形', '矩形批注', () => setTool('rect'));
    toolBtns.arrow = tool('箭头', '箭头批注', () => setTool('arrow'));
    toolBtns.text = tool('文字', '文字批注', () => setTool('text'));
    const color = document.createElement('input');
    color.type = 'color';
    color.className = 'file-color';
    color.value = view.color;
    color.title = '批注颜色';
    color.addEventListener('input', () => (view.color = color.value));
    tools.appendChild(color);
    tool('删除', '删除选中的批注对象', () => {
      if (view.selected == null || !view.ops[view.selected]) {
        showToast('请先用「选择」工具点选批注对象');
        return;
      }
      view.ops.splice(view.selected, 1);
      view.selected = null;
      view.dirty = true;
      redraw();
    });
    tool('↶', '撤销上一步批注', () => {
      view.ops.pop();
      redraw();
    });
    tool('清除', '清除全部批注', () => {
      view.ops = [];
      redraw();
    });
    const saveAnno = async () => {
      if (!view.ops.length) {
        showToast('还没有批注');
        return null;
      }
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height;
      const c = out.getContext('2d');
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const op of view.ops) drawOp(c, op);
      const saved = await ipc.savePng(filePath, out.toDataURL('image/png'));
      if (!saved || !saved.ok) {
        showToast('批注保存失败: ' + ((saved && saved.error) || '未知错误'));
        return null;
      }
      view.savedPath = saved.path;
      view.dirty = false;
      replacePromptThumb(filePath, saved.path);
      showToast('批注已保存: ' + saved.path);
      return saved.path;
    };
    tool('保存批注', '保存为新的PNG文件', saveAnno);
    tool('发送到输入框', '把图片路径填入输入框（有批注时自动先保存）', async () => {
      let sendPath = filePath;
      if (view.ops.length && (view.dirty || !view.savedPath)) {
        const saved = await saveAnno();
        if (saved) sendPath = saved;
      } else if (view.savedPath) {
        sendPath = view.savedPath;
      }
      if (!replacePromptThumb(filePath, sendPath)) insertPromptText(sendPath);
    });
    tool('－', '缩小', () => {
      view.scale = Math.max(0.1, view.scale / 1.25);
      apply();
    });
    tools.appendChild(zoomLabel);
    tool('＋', '放大', () => {
      view.scale = Math.min(10, view.scale * 1.25);
      apply();
    });
    tool('⟳', '旋转', () => {
      view.rotate = (view.rotate + 90) % 360;
      apply();
    });
    tool('1:1', '还原', () => {
      view.scale = 1;
      view.rotate = 0;
      apply();
    });
    body.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        view.scale = Math.min(10, Math.max(0.1, view.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
        apply();
      },
      { passive: false }
    );
    apply();
    toolbar.appendChild(tools);
    body.appendChild(stage);
  } else {
    const md = document.createElement('div');
    md.className = 'file-md';
    md.innerHTML = renderMarkdown(res.data);
    md.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') e.preventDefault();
    });
    body.appendChild(md);
  }
  pane.append(toolbar, body);
  els.terminals.appendChild(pane);
  const tab = {
    clientId: ++state.seq,
    kind: 'file',
    filePath,
    ptyId: null,
    cwd: filePath.replace(/[\\/][^\\/]*$/, ''),
    title: baseName(filePath),
    term: null,
    fit: null,
    pane,
    exited: false,
    busy: false,
    done: true,
    idleTimer: null
  };
  state.tabs.push(tab);
  activateTab(tab);
  if (annoView) tab.anno = annoView;
}

const MD_KEYS = [
  ['Ctrl+1 ~ Ctrl+6', '设置 1~6 级标题（再按一次取消）'],
  ['Ctrl+0', '清除标题，恢复正文'],
  ['Ctrl+B', '加粗 **文字**'],
  ['Ctrl+I', '斜体 *文字*'],
  ['Ctrl+Shift+X', '删除线 ~~文字~~'],
  ['Ctrl+Shift+`', '行内代码 `代码`'],
  ['Ctrl+Shift+K', '代码块'],
  ['Ctrl+K', '链接 [文字](地址)'],
  ['Ctrl+Shift+I', '图片 ![描述](路径)'],
  ['Ctrl+Shift+Q', '引用块'],
  ['Ctrl+L', '无序列表'],
  ['Ctrl+Shift+O', '有序列表'],
  ['Ctrl+Shift+-', '分隔线'],
  ['Ctrl+S', '保存']
];

let mdKeysMask = null;

function hideMdKeys() {
  if (!mdKeysMask) return;
  if (mdKeysMask._onKey) document.removeEventListener('keydown', mdKeysMask._onKey);
  mdKeysMask.remove();
  mdKeysMask = null;
}

function showMdKeys() {
  hideMdKeys();
  const mask = document.createElement('div');
  mask.className = 'md-keys';
  const card = document.createElement('div');
  card.className = 'md-keys-card';
  const title = document.createElement('div');
  title.className = 'md-keys-title';
  title.textContent = 'Markdown 快捷键';
  const table = document.createElement('table');
  for (const [key, desc] of MD_KEYS) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.className = 'md-keys-k';
    td1.textContent = key;
    const td2 = document.createElement('td');
    td2.textContent = desc;
    tr.append(td1, td2);
    table.appendChild(tr);
  }
  const tip = document.createElement('div');
  tip.className = 'md-keys-tip';
  tip.textContent = '点击空白处或按 Esc 关闭';
  card.append(title, table, tip);
  mask.appendChild(card);
  mask.addEventListener('mousedown', (e) => {
    if (e.target === mask) hideMdKeys();
  });
  const onKey = (e) => {
    if (e.key === 'Escape') hideMdKeys();
  };
  document.addEventListener('keydown', onKey);
  mask._onKey = onKey;
  mdKeysMask = mask;
  document.body.appendChild(mask);
}

function mdEachLine(ta, fn) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let le = v.indexOf('\n', e);
  if (le === -1) le = v.length;
  const block = v.slice(ls, le);
  const next = block.split('\n').map(fn).join('\n');
  if (next === block) return;
  ta.value = v.slice(0, ls) + next + v.slice(le);
  ta.setSelectionRange(ls, ls + next.length);
}

function mdHeading(ta, level) {
  mdEachLine(ta, (line) => {
    const m = line.match(/^(#{1,6})\s+/);
    const rest = m ? line.replace(/^#{1,6}\s+/, '') : line;
    if (level && (!m || m[1].length !== level)) return '#'.repeat(level) + ' ' + rest;
    return rest;
  });
}

function mdPrefix(ta, prefix) {
  mdEachLine(ta, (line) => (line.startsWith(prefix) ? line.slice(prefix.length) : prefix + line));
}

function mdWrap(ta, marker, placeholder) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  if (s >= marker.length && e + marker.length <= v.length) {
    const before = v.slice(s - marker.length, s);
    const after = v.slice(e, e + marker.length);
    if (before === marker && after === marker && e > s) {
      ta.value = v.slice(0, s - marker.length) + v.slice(s, e) + v.slice(e + marker.length);
      ta.setSelectionRange(s - marker.length, e - marker.length);
      return;
    }
  }
  const sel = v.slice(s, e) || placeholder;
  ta.value = v.slice(0, s) + marker + sel + marker + v.slice(e);
  ta.setSelectionRange(s + marker.length, s + marker.length + sel.length);
}

function mdLink(ta, isImage) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const sel = v.slice(s, e);
  const text = sel || (isImage ? '描述' : '链接文字');
  const insert = (isImage ? '![' : '[') + text + '](地址)';
  ta.value = v.slice(0, s) + insert + v.slice(e);
  const p = s + (isImage ? 2 : 1) + text.length + 3;
  ta.setSelectionRange(p, p + 2);
}

function mdCodeBlock(ta) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const sel = v.slice(s, e);
  if (sel) {
    ta.value = v.slice(0, s) + '```\n' + sel + '\n```' + v.slice(e);
    ta.setSelectionRange(s + 4, s + 4 + sel.length);
  } else {
    ta.value = v.slice(0, s) + '```\n\n```' + v.slice(e);
    ta.setSelectionRange(s + 4, s + 4);
  }
}

function mdHr(ta) {
  const v = ta.value;
  const s = ta.selectionStart;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  ta.value = v.slice(0, ls) + '---\n' + v.slice(ls);
  ta.setSelectionRange(ls + 4, ls + 4);
}

function mdParseBlocks(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  const blank = (s) => !s.trim();
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) {
      i++;
      continue;
    }
    if (/^\s*```/.test(line)) {
      const buf = [line];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
      if (i < lines.length) buf.push(lines[i++]);
      blocks.push({ type: 'code', text: buf.join('\n') });
      continue;
    }
    if (/^#{1,6}\s+/.test(line)) {
      blocks.push({ type: 'head', text: line });
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: 'hr', text: line });
      i++;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && !blank(lines[i]) && /^\s*>/.test(lines[i])) buf.push(lines[i++]);
      blocks.push({ type: 'quote', text: buf.join('\n') });
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const buf = [];
      while (i < lines.length && !blank(lines[i]) && (/^\s*[-*+]\s+/.test(lines[i]) || /^\s*\d+[.)]\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) buf.push(lines[i++]);
      blocks.push({ type: 'list', text: buf.join('\n') });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) buf.push(lines[i++]);
      blocks.push({ type: 'table', text: buf.join('\n') });
      continue;
    }
    const buf = [];
    while (i < lines.length && !blank(lines[i]) && !/^(#{1,6}\s+|\s*```|\s*>|\s*[-*+]\s|\s*\d+[.)]\s|\s*\|.*\|\s*$)/.test(lines[i])) buf.push(lines[i++]);
    blocks.push({ type: 'para', text: buf.join('\n') });
  }
  return blocks;
}

let mdOutlineWidth = 220;

async function openMdTab(filePath) {
  const res = await ipc.readFile(filePath);
  if (!res || !res.ok) {
    showToast('文件读取失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  const pane = document.createElement('div');
  pane.className = 'term-pane file-pane';
  const toolbar = document.createElement('div');
  toolbar.className = 'file-toolbar';
  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = baseName(filePath);
  name.title = filePath;
  toolbar.appendChild(name);
  const tools = document.createElement('span');
  tools.className = 'file-tools';
  const body = document.createElement('div');
  body.className = 'md-body';
  const outline = document.createElement('div');
  outline.className = 'md-outline hidden';
  outline.style.width = mdOutlineWidth + 'px';
  const outlineDrag = document.createElement('div');
  outlineDrag.className = 'col-resizer md-outline-resizer hidden';
  const view = document.createElement('div');
  view.className = 'file-md mdb-view';
  body.append(outline, outlineDrag, view);

  const original = String(res.data || '').replace(/\r\n?/g, '\n');
  const blocks = mdParseBlocks(original);
  if (!blocks.length) blocks.push({ type: 'para', text: '' });
  const blockEls = [];
  let dirty = false;
  let editing = null;
  let outlineTimer = null;
  let savedSrc = original;

  const content = () => blocks.map((b) => b.text).join('\n\n') + '\n';
  const markDirty = () => {
    if (!dirty) {
      dirty = true;
      name.textContent = baseName(filePath) + ' ●';
    }
  };
  const doSave = async () => {
    commitEdit();
    const data = dirty ? content() : savedSrc;
    const r = await ipc.writeFile(filePath, data);
    if (r && r.ok) {
      if (dirty) savedSrc = data;
      dirty = false;
      name.textContent = baseName(filePath);
      showToast('已保存');
    } else {
      showToast('保存失败: ' + ((r && r.error) || '未知错误'));
    }
  };

  const autosize = (ta) => {
    ta.style.height = 'auto';
    ta.style.height = Math.max(21, ta.scrollHeight) + 'px';
  };
  const paintBlock = (idx) => {
    const b = blocks[idx];
    blockEls[idx].innerHTML = b.text.trim() ? renderMarkdown(b.text) : '';
  };
  const buildOutline = () => {
    outline.innerHTML = '';
    const items = [];
    blocks.forEach((b, i) => {
      if (b.type === 'head') {
        const m = b.text.match(/^(#{1,6})\s+(.*)$/);
        if (m) items.push({ level: m[1].length, text: m[2].replace(/\s*#+\s*$/, ''), idx: i });
      }
    });
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'md-outline-empty';
      empty.textContent = '暂无标题（用 # 号创建）';
      outline.appendChild(empty);
      return;
    }
    items.forEach((it) => {
      const b = document.createElement('button');
      b.className = 'md-outline-item';
      b.style.paddingLeft = 10 + (it.level - 1) * 13 + 'px';
      b.textContent = it.text || '(无标题文字)';
      b.title = it.text || '';
      b.addEventListener('click', () => {
        commitEdit();
        const el = blockEls[it.idx];
        if (el) el.scrollIntoView({ block: 'start' });
      });
      outline.appendChild(b);
    });
  };
  const scheduleOutline = () => {
    clearTimeout(outlineTimer);
    outlineTimer = setTimeout(buildOutline, 150);
  };
  const rebuild = () => {
    view.innerHTML = '';
    blockEls.length = 0;
    for (const b of blocks) {
      const el = document.createElement('div');
      el.className = 'mdb mdb-' + b.type;
      el.innerHTML = b.text.trim() ? renderMarkdown(b.text) : '';
      view.appendChild(el);
      blockEls.push(el);
    }
    scheduleOutline();
  };

  const commitEdit = () => {
    if (!editing) return;
    const { idx, ta } = editing;
    editing = null;
    if (ta.value !== blocks[idx].text) {
      blocks[idx].text = ta.value;
      markDirty();
    }
    paintBlock(idx);
    scheduleOutline();
  };

  const editBlock = (idx, caret) => {
    commitEdit();
    if (idx < 0 || idx >= blocks.length) return;
    const ta = document.createElement('textarea');
    ta.className = 'mdb-edit';
    ta.spellcheck = false;
    ta.value = blocks[idx].text;
    blockEls[idx].innerHTML = '';
    blockEls[idx].appendChild(ta);
    autosize(ta);
    ta.focus();
    const p = caret == null ? ta.value.length : caret;
    ta.setSelectionRange(p, p);
    editing = { idx, ta };
    ta.addEventListener('input', () => {
      autosize(ta);
      markDirty();
    });
    ta.addEventListener('blur', () => {
      if (editing && editing.ta === ta) commitEdit();
    });
  };

  view.addEventListener('mousedown', (e) => {
    const el = e.target.closest ? e.target.closest('.mdb') : null;
    if (editing && blockEls[editing.idx] === el) return;
    if (el) {
      const idx = blockEls.indexOf(el);
      if (idx >= 0) requestAnimationFrame(() => editBlock(idx));
      return;
    }
    if (e.target === view) {
      requestAnimationFrame(() => {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'para' && !last.text.trim()) editBlock(blocks.length - 1, 0);
        else {
          blocks.push({ type: 'para', text: '' });
          rebuild();
          markDirty();
          editBlock(blocks.length - 1, 0);
        }
      });
    }
  });

  view.addEventListener('keydown', (e) => {
    const ta = e.target;
    if (!ta.classList || !ta.classList.contains('mdb-edit') || !editing || editing.ta !== ta) return;
    const idx = editing.idx;
    if (e.ctrlKey && !e.altKey) {
      const shift = e.shiftKey;
      const k = e.key.toLowerCase();
      let done = true;
      if (!shift && e.key >= '1' && e.key <= '6') mdHeading(ta, +e.key);
      else if (!shift && e.key === '0') mdHeading(ta, 0);
      else if (!shift && k === 'b') mdWrap(ta, '**', '加粗');
      else if (!shift && k === 'i') mdWrap(ta, '*', '斜体');
      else if (shift && k === 'x') mdWrap(ta, '~~', '删除线');
      else if (shift && e.code === 'Backquote') mdWrap(ta, '`', '代码');
      else if (shift && k === 'k') mdCodeBlock(ta);
      else if (!shift && k === 'k') mdLink(ta, false);
      else if (shift && k === 'i') mdLink(ta, true);
      else if (shift && k === 'q') mdPrefix(ta, '> ');
      else if (!shift && k === 'l') mdPrefix(ta, '- ');
      else if (shift && k === 'o') mdPrefix(ta, '1. ');
      else if (shift && e.code === 'Minus') mdHr(ta);
      else if (!shift && k === 's') {
        e.preventDefault();
        doSave();
        return;
      } else done = false;
      if (done) {
        e.preventDefault();
        autosize(ta);
        markDirty();
        scheduleOutline();
        return;
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      commitEdit();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart;
      ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(ta.selectionEnd);
      ta.setSelectionRange(s + 2, s + 2);
      autosize(ta);
      markDirty();
      return;
    }
    if (e.key === 'Backspace' && ta.selectionStart === 0 && ta.selectionEnd === 0 && !ta.value && blocks.length > 1) {
      e.preventDefault();
      blocks.splice(idx, 1);
      editing = null;
      rebuild();
      markDirty();
      editBlock(Math.max(0, idx - 1));
      return;
    }
    if (e.key === 'ArrowUp' && ta.selectionStart === 0 && ta.selectionEnd === 0 && idx > 0) {
      e.preventDefault();
      editBlock(idx - 1);
      return;
    }
    if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length && ta.selectionEnd === ta.value.length && idx < blocks.length - 1) {
      e.preventDefault();
      editBlock(idx + 1);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      const b = blocks[idx];
      if (b.type === 'code') return;
      const pos = ta.selectionStart;
      const ls = ta.value.lastIndexOf('\n', pos - 1) + 1;
      let le = ta.value.indexOf('\n', pos);
      if (le === -1) le = ta.value.length;
      const line = ta.value.slice(ls, le);
      const lm = line.match(/^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/);
      if (b.type === 'quote') {
        const qm = line.match(/^(\s*)>\s?(.*)$/);
        if (qm) {
          e.preventDefault();
          if (!qm[2].trim()) {
            b.text = (ta.value.slice(0, ls) + ta.value.slice(le + 1 <= ta.value.length ? le + 1 : ta.value.length)).replace(/\n+$/, '');
            editing = null;
            if (b.text.trim()) {
              blocks.splice(idx + 1, 0, { type: 'para', text: '' });
              rebuild();
              markDirty();
              editBlock(idx + 1, 0);
            } else {
              blocks.splice(idx, 1, { type: 'para', text: '' });
              rebuild();
              markDirty();
              editBlock(idx, 0);
            }
            return;
          }
          const ins = '\n> ';
          ta.value = ta.value.slice(0, pos) + ins + ta.value.slice(ta.selectionEnd);
          ta.setSelectionRange(pos + ins.length, pos + ins.length);
          autosize(ta);
          markDirty();
          return;
        }
      }
      if (b.type === 'list' && lm) {
        e.preventDefault();
        if (!lm[4].trim()) {
          b.text = (ta.value.slice(0, ls) + ta.value.slice(le + 1 <= ta.value.length ? le + 1 : ta.value.length)).replace(/\n+$/, '');
          editing = null;
          if (b.text.trim()) {
            blocks.splice(idx + 1, 0, { type: 'para', text: '' });
            rebuild();
            markDirty();
            editBlock(idx + 1, 0);
          } else {
            blocks.splice(idx, 1, { type: 'para', text: '' });
            rebuild();
            markDirty();
            editBlock(idx, 0);
          }
          return;
        }
        const marker = lm[1] + (lm[3] ? parseInt(lm[3], 10) + 1 + lm[2].slice(lm[3].length) : lm[2]) + ' ';
        const ins = '\n' + marker;
        ta.value = ta.value.slice(0, pos) + ins + ta.value.slice(ta.selectionEnd);
        ta.setSelectionRange(pos + ins.length, pos + ins.length);
        autosize(ta);
        markDirty();
        return;
      }
      e.preventDefault();
      const after = ta.value.slice(pos);
      b.text = ta.value.slice(0, pos);
      editing = null;
      if (after) blocks.splice(idx + 1, 0, { type: 'para', text: after });
      blocks.splice(idx + 1, 0, { type: 'para', text: '' });
      rebuild();
      markDirty();
      editBlock(idx + 1, 0);
      return;
    }
  });

  const tool = (label, title, fn) => {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.title = title;
    btn.addEventListener('click', fn);
    tools.appendChild(btn);
    return btn;
  };
  tool('保存', '保存（Ctrl+S）', doSave);
  const outlineBtn = tool('大纲', '查看目录', () => {
    const open = outline.classList.contains('hidden');
    outline.classList.toggle('hidden', !open);
    outlineDrag.classList.toggle('hidden', !open);
    outlineBtn.classList.toggle('active', open);
    if (open) buildOutline();
  });
  tool('快捷键', '查看格式快捷键', showMdKeys);

  let owDragging = false;
  let owStartX = 0;
  let owStartW = 0;
  outlineDrag.addEventListener('mousedown', (e) => {
    owDragging = true;
    owStartX = e.clientX;
    owStartW = outline.getBoundingClientRect().width;
    document.body.classList.add('resizing');
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!owDragging) return;
    mdOutlineWidth = Math.round(Math.min(480, Math.max(120, owStartW + (e.clientX - owStartX))));
    outline.style.width = mdOutlineWidth + 'px';
  });
  window.addEventListener('mouseup', () => {
    if (!owDragging) return;
    owDragging = false;
    document.body.classList.remove('resizing');
    ipc.saveSettings({ mdOutlineWidth: mdOutlineWidth });
  });

  toolbar.appendChild(tools);
  pane.append(toolbar, body);
  els.terminals.appendChild(pane);
  const tab = {
    clientId: ++state.seq,
    kind: 'file',
    filePath,
    ptyId: null,
    cwd: filePath.replace(/[\\/][^\\/]*$/, ''),
    title: baseName(filePath),
    term: null,
    fit: null,
    pane,
    exited: false,
    busy: false,
    done: true,
    idleTimer: null
  };
  state.tabs.push(tab);
  activateTab(tab);
  rebuild();
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inlineMd(s) {
  const codes = [];
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, (m, c) => {
      codes.push('<code>' + c + '</code>');
      return '\x00' + (codes.length - 1) + '\x00';
    })
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\x00(\d+)\x00/g, (m, i) => codes[+i]);
}

function renderMdList(items) {
  const nodes = items.map((s) => {
    const m = s.match(/^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)$/);
    return { indent: m[1].length, ordered: !!m[3], text: m[4] };
  });
  const build = (arr) => {
    const indent = arr[0].indent;
    let html = arr[0].ordered ? '<ol>' : '<ul>';
    let i = 0;
    while (i < arr.length) {
      if (arr[i].indent < indent) break;
      html += '<li>' + inlineMd(arr[i].text);
      i++;
      if (i < arr.length && arr[i].indent > indent) {
        const sub = [];
        while (i < arr.length && arr[i].indent > indent) sub.push(arr[i++]);
        html += build(sub);
      }
      html += '</li>';
    }
    return html + (arr[0].ordered ? '</ol>' : '</ul>');
  };
  return build(nodes);
}

function renderMarkdown(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let html = '';
  let para = [];
  const flushPara = () => {
    if (!para.length) return;
    html += '<p>' + para.map(inlineMd).join('<br>') + '</p>';
    para = [];
  };
  const tableRow = /^\s*\|.*\|\s*$/;
  const tableSep = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
  const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*```([\w+-]*)\s*$/);
    if (fence) {
      flushPara();
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
      html += '<pre><code>' + escapeHtml(buf.join('\n')) + '</code></pre>';
      continue;
    }
    const head = line.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (head) {
      flushPara();
      const lvl = head[1].length;
      html += '<h' + lvl + '>' + inlineMd(head[2]) + '</h' + lvl + '>';
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushPara();
      html += '<hr>';
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      flushPara();
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      i--;
      html += '<blockquote>' + renderMarkdown(buf.join('\n')) + '</blockquote>';
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      flushPara();
      const items = [];
      const firstOrdered = /^\s*\d+[.)]\s+/.test(lines[i]);
      const firstIndent = lines[i].match(/^\s*/)[0].length;
      while (i < lines.length && (/^\s*[-*+]\s+/.test(lines[i]) || /^\s*\d+[.)]\s+/.test(lines[i]))) {
        const indent = lines[i].match(/^\s*/)[0].length;
        if (/^\s*\d+[.)]\s+/.test(lines[i]) !== firstOrdered && indent <= firstIndent) break;
        items.push(lines[i++]);
      }
      i--;
      html += renderMdList(items);
      continue;
    }
    if (tableRow.test(line) && i + 1 < lines.length && tableSep.test(lines[i + 1])) {
      flushPara();
      const rows = [lines[i++], lines[i++]];
      while (i < lines.length && tableRow.test(lines[i])) rows.push(lines[i++]);
      i--;
      let t = '<table><thead><tr>' + cells(rows[0]).map((c) => '<th>' + inlineMd(c) + '</th>').join('') + '</tr></thead><tbody>';
      for (let r = 2; r < rows.length; r++) t += '<tr>' + cells(rows[r]).map((c) => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>';
      html += t + '</tbody></table>';
      continue;
    }
    if (!line.trim()) {
      flushPara();
      continue;
    }
    para.push(line.trim());
  }
  flushPara();
  return html;
}

async function openAsAdmin(dir) {
  const res = await ipc.openAdmin(dir);
  if (!res || !res.ok) showToast('管理员身份打开失败: ' + ((res && res.error) || '未知错误'));
}

async function refreshBrowseDir(dir) {
  const node = findBrowseNode(state.browseTree, dir);
  if (!node) return;
  node.expanded = true;
  await loadChildren(node);
  renderBrowse();
}

let quickDrag = null;

function resetQuickDrag() {
  quickDrag = null;
  clearQuickDropMarks();
}

function clearQuickDropMarks() {
  document.querySelectorAll('.drag-before, .drag-after, .drop-hot').forEach((el) => {
    el.classList.remove('drag-before', 'drag-after', 'drop-hot');
  });
}

async function persistQuickOrder() {
  const saved = await ipc.saveQuickCommands(state.quick);
  state.quick = saved;
  renderQuickbar(saved);
  if (!els.quickFolderMenu.classList.contains('hidden')) renderQuickFolderMenu();
  return saved;
}

async function dropQuickOnTop(targetIndex, after) {
  if (!quickDrag) return;
  const from = quickDrag.from;
  if (from === targetIndex && !state.quick[from].folder) {
    quickDrag = null;
    return;
  }
  const item = state.quick.splice(from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = false;
  const t = targetIndex > from ? targetIndex - 1 : targetIndex;
  state.quick.splice(t + (after ? 1 : 0), 0, item);
  hideQuickFolder();
  await persistQuickOrder();
}

async function dropQuickToTopEnd() {
  if (!quickDrag) return;
  const item = state.quick.splice(quickDrag.from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = false;
  state.quick.push(item);
  hideQuickFolder();
  await persistQuickOrder();
}

async function dropQuickIntoFolder() {
  if (!quickDrag) return;
  const item = state.quick.splice(quickDrag.from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = true;
  let idx = state.quick.length;
  for (let i = state.quick.length - 1; i >= 0; i--) {
    if (state.quick[i].folder) {
      idx = i + 1;
      break;
    }
  }
  state.quick.splice(idx, 0, item);
  hideQuickFolder();
  await persistQuickOrder();
}

async function dropQuickInFolder(targetIndex, after) {
  if (!quickDrag) return;
  const from = quickDrag.from;
  if (from === targetIndex) {
    quickDrag = null;
    return;
  }
  const item = state.quick.splice(from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = true;
  const t = targetIndex > from ? targetIndex - 1 : targetIndex;
  state.quick.splice(t + (after ? 1 : 0), 0, item);
  await persistQuickOrder();
}

function hideQuickFolder() {
  els.quickFolderMenu.classList.add('hidden');
}

function renderQuickFolderMenu() {
  const menu = els.quickFolderMenu;
  menu.innerHTML = '';
  const items = [];
  state.quick.forEach((item, index) => {
    if (item && item.command && item.folder) items.push({ item, index });
  });
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'quick-folder-empty';
    empty.textContent = '把快捷指令拖到这里';
    menu.appendChild(empty);
    return;
  }
  for (const entry of items) {
    const btn = document.createElement('button');
    btn.className = 'quick-folder-item';
    btn.textContent = entry.item.label || entry.item.command;
    btn.title = entry.item.command;
    btn.draggable = true;
    btn.addEventListener('click', () => {
      hideQuickFolder();
      insertText(entry.item.command);
    });
    btn.addEventListener('dragstart', (e) => {
      quickDrag = { from: entry.index };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', entry.item.label || entry.item.command);
    });
    btn.addEventListener('dragend', resetQuickDrag);
    btn.addEventListener('dragover', (e) => {
      if (!quickDrag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = btn.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      btn.classList.toggle('drag-before', !after);
      btn.classList.toggle('drag-after', after);
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drag-before', 'drag-after'));
    btn.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = btn.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      clearQuickDropMarks();
      dropQuickInFolder(entry.index, after);
    });
    menu.appendChild(btn);
  }
}

function toggleQuickFolder() {
  if (!els.quickFolderMenu.classList.contains('hidden')) {
    hideQuickFolder();
    return;
  }
  renderQuickFolderMenu();
  els.quickFolderMenu.classList.remove('hidden');
  const btn = els.quickbar.querySelector('#quick-folder');
  const b = btn.getBoundingClientRect();
  const m = els.quickFolderMenu.getBoundingClientRect();
  const left = Math.max(4, Math.min(b.left, window.innerWidth - m.width - 4));
  let top = b.top - m.height - 6;
  if (top < 4) top = Math.max(4, Math.min(b.bottom + 6, window.innerHeight - m.height - 4));
  els.quickFolderMenu.style.left = left + 'px';
  els.quickFolderMenu.style.top = top + 'px';
}

function renderQuickbar(list) {
  els.quickbar.innerHTML = '';
  const folder = document.createElement('button');
  folder.id = 'quick-folder';
  folder.className = 'quick quick-folder';
  folder.draggable = false;
  folder.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M1.5 4.5h4.2l1.2 1.5h7.6v7H1.5z"></path></svg>';
  const folderName = document.createElement('span');
  folderName.textContent = state.quickFolderName || '快捷指令夹';
  folder.appendChild(folderName);
  folder.addEventListener('click', () => toggleQuickFolder());
  folder.addEventListener('dragover', (e) => {
    if (!quickDrag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    folder.classList.add('drop-hot');
  });
  folder.addEventListener('dragleave', () => folder.classList.remove('drop-hot'));
  folder.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    folder.classList.remove('drop-hot');
    dropQuickIntoFolder();
  });
  els.quickbar.appendChild(folder);
  list.forEach((item, index) => {
    if (!item || !item.command || item.folder) return;
    const btn = document.createElement('button');
    btn.className = 'quick';
    btn.textContent = item.label || item.command;
    btn.title = item.command;
    btn.draggable = true;
    btn.addEventListener('click', () => insertText(item.command));
    btn.addEventListener('dragstart', (e) => {
      quickDrag = { from: index };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', item.label || item.command);
    });
    btn.addEventListener('dragend', resetQuickDrag);
    btn.addEventListener('dragover', (e) => {
      if (!quickDrag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = btn.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      btn.classList.toggle('drag-before', !after);
      btn.classList.toggle('drag-after', after);
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drag-before', 'drag-after'));
    btn.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = btn.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      clearQuickDropMarks();
      dropQuickOnTop(index, after);
    });
    els.quickbar.appendChild(btn);
  });
  const count = list.filter((item) => item && item.folder).length;
  const name = state.quickFolderName || '快捷指令夹';
  folder.title = count ? name + '（' + count + ' 项）：把快捷指令拖到这里' : name + '：把快捷指令拖到这里';
}

async function loadQuickCommands() {
  const list = await ipc.quickCommands();
  state.quick = list;
  renderQuickbar(list);
}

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

  mdOutlineWidth = Math.round(outlineWidth);
  document.querySelectorAll('.md-outline').forEach((el) => { el.style.width = mdOutlineWidth + 'px'; });

  favRatio = favPercent / 100;
  applyFavoritesRatio(true);

  applyFontScale(scale);
  state.theme.tokens = window.Theme.capture();
  const patch = { theme: state.theme, fontScale: Math.round(scale), uiSizes: state.uiSizes, layoutRanges: nextRanges, mdOutlineWidth, favRatio };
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
  els.uiMdOutline.value = Math.round(mdOutlineWidth);
  els.uiFavRatio.value = Math.round(favRatio * 100);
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

function renderQuickEditor(list) {
  els.quickRows.innerHTML = '';
  for (const item of list) {
    const row = document.createElement('div');
    row.className = 'quick-row';
    row.dataset.folder = item.folder ? '1' : '';
    const label = document.createElement('input');
    label.type = 'text';
    label.value = item.label || '';
    label.placeholder = '中文说明';
    const command = document.createElement('input');
    command.type = 'text';
    command.value = item.command || '';
    command.placeholder = '指令（如 /clear）';
    const del = document.createElement('button');
    del.className = 'quick-del';
    del.textContent = '删除';
    del.addEventListener('click', () => row.remove());
    row.append(label, command, del);
    els.quickRows.appendChild(row);
  }
}

function collectQuickRows() {
  const list = [];
  for (const row of els.quickRows.querySelectorAll('.quick-row')) {
    const inputs = row.querySelectorAll('input');
    list.push({ label: inputs[0].value, command: inputs[1].value, folder: row.dataset.folder === '1' });
  }
  return list;
}

function applyQuickFolderName() {
  const name = els.quickFolderName.value.trim() || '快捷指令夹';
  state.quickFolderName = name;
  els.quickFolderName.value = name;
  renderQuickbar(state.quick || []);
  if (!els.quickFolderMenu.classList.contains('hidden')) renderQuickFolderMenu();
  ipc.saveSettings({ quickFolderName: name });
}

async function saveQuickEditor() {
  applyQuickFolderName();
  const saved = await ipc.saveQuickCommands(collectQuickRows());
  state.quick = saved;
  renderQuickbar(saved);
  renderQuickEditor(saved);
  showToast('快捷指令已保存');
}

async function saveDroppedFile(file) {
  const buffer = await file.arrayBuffer();
  let name = file.name || 'paste.bin';
  if (!name.includes('.')) {
    if (file.type === 'image/png') name = 'paste.png';
    else if (file.type === 'image/jpeg') name = 'paste.jpg';
    else if (file.type === 'image/webp') name = 'paste.webp';
    else if (file.type === 'image/gif') name = 'paste.gif';
    else name = 'paste.bin';
  }
  return ipc.saveImage(name, buffer);
}

async function handlePaste(event) {
  const items = event.clipboardData && event.clipboardData.items;
  if (!items) return;
  const files = [];
  for (const item of items) {
    if (item.kind === 'file') {
      const f = item.getAsFile();
      if (f) files.push(f);
    }
  }
  if (!files.length) {
    const text = event.clipboardData ? event.clipboardData.getData('text/plain') : '';
    if (text) {
      event.preventDefault();
      insertText(text.replace(/\r\n/g, '\n'));
    }
    return;
  }
  event.preventDefault();
  for (const file of files) {
    try {
      const saved = await saveDroppedFile(file);
      insertText('"' + saved + '"');
    } catch (err) {
      showToast('图片保存失败: ' + err.message);
    }
  }
}

async function handleDrop(event) {
  event.preventDefault();
  document.body.classList.remove('dragging');
  const files = Array.from((event.dataTransfer && event.dataTransfer.files) || []);
  if (!files.length) return;
  for (const file of files) {
    try {
      const src = ipc.filePath(file);
      const saved = src ? await ipc.copyFile(src) : await saveDroppedFile(file);
      insertText('"' + saved + '"');
    } catch (err) {
      showToast('附件保存失败: ' + err.message);
    }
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
const BUILTIN_COMMANDS = [
  ['/clear', '清空上下文，开始全新对话'],
  ['/compact', '压缩上下文，释放对话占用'],
  ['/model', '切换大模型'],
  ['/init', '初始化项目，生成 CLAUDE.md'],
  ['/help', '查看帮助与命令说明'],
  ['/config', '打开设置面板'],
  ['/review', '审查当前代码变更'],
  ['/memory', '查看与编辑记忆文件'],
  ['/agents', '管理子代理'],
  ['/mcp', '管理 MCP 服务器'],
  ['/permissions', '管理工具权限'],
  ['/resume', '恢复之前的会话'],
  ['/export', '导出对话记录'],
  ['/cost', '查看本次会话用量与费用'],
  ['/doctor', '检查安装健康状态'],
  ['/status', '查看账户与版本状态'],
  ['/vim', '切换 vim 输入模式'],
  ['/login', '登录账户'],
  ['/logout', '退出账户'],
  ['/bug', '提交问题报告']
];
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


function clampWidth(value, min, max) {
  const n = parseFloat(value) || 0;
  return Math.min(max, Math.max(min, n));
}

const appEl = document.getElementById('app');

const layout = {
  histLeft: 260,
  chatLeft: 600,
  histSplit: 0,
  chatSplit: 0,
  ready: false
};

function layoutWidth() {
  return appEl.clientWidth || window.innerWidth || 1;
}

function layoutHeight() {
  return appEl.clientHeight || window.innerHeight || 1;
}

function minChatWidth() {
  return Math.min(360, Math.max(240, Math.round(layoutWidth() * 0.3)));
}

const layoutView = {
  histLeft: 260,
  chatLeft: 600,
  histSplit: 0,
  chatSplit: 0
};

function computeLayoutView() {
  const W = layoutWidth();
  const H = layoutHeight();
  const minChat = minChatWidth();
  const view = {
    histLeft: layout.histLeft,
    chatLeft: layout.chatLeft,
    histSplit: layout.histSplit,
    chatSplit: layout.chatSplit
  };
  view.chatLeft = clampWidth(view.chatLeft, 280, Math.max(280, W - minChat));
  view.histLeft = clampWidth(view.histLeft, 120, Math.max(120, view.chatLeft - 140));
  view.chatLeft = Math.max(view.chatLeft, Math.min(view.histLeft + 140, W));
  view.histSplit = clampWidth(view.histSplit, 90, Math.max(90, H - 90));
  view.chatSplit = clampWidth(view.chatSplit, 90, Math.max(90, H - 120));
  return view;
}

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
    mdOutlineWidth = Math.round(Number(settings.mdOutlineWidth));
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
