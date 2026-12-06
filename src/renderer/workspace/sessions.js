import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { baseName, fmtSessionTime, projectKeyOf, groupSessionsByProject } from '../core/format.js';
import { showToast } from '../core/feedback.js';
import { buildGreetingPage } from './welcome.js';
import { peekTitleText, schedulePeekSync, openPeek, closePeek } from './peek.js';
import { chatRenderHistory } from '../chat/render.js';
import { showContextMenu } from '../ui/context-menu.js';

const HISTORY_PAGE_STEP = 200;
const historyView = {
  global: { sig: '', page: 120, limit: 120 },
  current: { sig: '', page: 200, limit: 200 }
};
const FOLDER_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2c.4 0 .78.16 1.06.44l1.3 1.3c.28.28.66.44 1.06.44h5.38A1.5 1.5 0 0 1 19 8.68V17.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 17.5V6.5z"></path></svg>';

export function activeTab() {
  return state.tabs.find((t) => t.clientId === state.activeClientId) || null;
}

export function markDone(tab) {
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

export function clearDone(tab) {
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

export function renderTabs() {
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

export function updateWelcomeVisibility() {
  if (!els.welcomePane) return;
  const welcome = !state.tabs.length;
  els.welcomePane.style.display = welcome ? '' : 'none';
  document.body.classList.toggle('chat-open', !welcome);
  document.body.classList.toggle('poem-welcome', welcome);
  if (els.prompt) els.prompt.dataset.placeholder = welcome ? '' : 'Ctrl+Enter 发送；Esc 中断当前回复';
}

export function activateTab(tab) {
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

export function createChatTab(cwd) {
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

export function closeTab(tab) {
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

function pageLimit(view, sig) {
  if (view.sig !== sig) {
    view.sig = sig;
    view.limit = view.page;
  }
  return view.limit;
}

function sessionRow(s, showDir) {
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
  return li;
}

function appendLoadMore(container, items, showDir, view, start) {
  const li = document.createElement('li');
  li.className = 'load-more';
  li.textContent = '显示更多（还有 ' + (items.length - start) + ' 条）';
  li.addEventListener('click', () => {
    const end = Math.min(items.length, start + HISTORY_PAGE_STEP);
    li.remove();
    for (let i = start; i < end; i++) container.appendChild(sessionRow(items[i], showDir));
    view.limit = end;
    if (end < items.length) appendLoadMore(container, items, showDir, view, end);
  });
  container.appendChild(li);
}

export function renderSessionList(container, items, showDir, emptyText, more) {
  container.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = emptyText || '暂无对话';
    container.appendChild(empty);
    return;
  }
  const view = more ? more.view : null;
  const shown = view ? Math.min(items.length, pageLimit(view, more.sig)) : items.length;
  for (let i = 0; i < shown; i++) container.appendChild(sessionRow(items[i], showDir));
  if (shown < items.length) appendLoadMore(container, items, showDir, view, shown);
}

export async function deleteSession(s) {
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

export async function openSessionTab(s) {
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

export function clearPickedPath() {
  state.picked = null;
}

export function renderCurrentHistory() {
  if (state.historyMode === 'directory' && state.selectedHistoryFolder) {
    renderFolderHistory();
    return;
  }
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
    els.currentCwd.title = '';
    els.currentCount.textContent = '0';
    renderSessionList(els.currentHistory, [], false);
    return;
  }
  state.currentTarget = target;
  els.currentCwd.textContent = target;
  els.currentCwd.title = target;
  const key = projectKeyOf(target);
  const q = (els.currentSearch.value || '').trim().toLowerCase();
  let items = state.sessions.filter((s) => s.key === key);
  if (q) items = items.filter((s) => String(s.title || '').toLowerCase().includes(q));
  els.currentCount.textContent = String(items.length);
  renderSessionList(els.currentHistory, items, false, q ? '无匹配对话' : '暂无对话', { view: historyView.current, sig: target + '|' + q });
}

function renderFolderHistory() {
  const sel = state.selectedHistoryFolder;
  const items = state.sessions.filter((s) => s.key === sel.key);
  const q = (els.currentSearch.value || '').trim().toLowerCase();
  const hits = q ? items.filter((s) => String(s.title || '').toLowerCase().includes(q)) : items;
  const label = sel.cwd || sel.name;
  state.currentTarget = label;
  els.currentCwd.textContent = label;
  els.currentCwd.title = label;
  els.currentCount.textContent = String(hits.length);
  const emptyText = !items.length ? '该文件夹暂无历史对话' : q ? '无匹配对话' : '暂无对话';
  renderSessionList(els.currentHistory, hits, false, emptyText, { view: historyView.current, sig: sel.key + '|' + q });
}

function renderFolderList(container, groups, emptyText) {
  container.innerHTML = '';
  if (!groups.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = emptyText;
    container.appendChild(empty);
    return;
  }
  const sel = state.selectedHistoryFolder;
  for (const g of groups) {
    const li = document.createElement('li');
    li.className = 'session-item folder-item' + (sel && sel.key === g.key ? ' selected' : '');
    li.dataset.key = g.key;
    li.title = g.cwd || g.key;
    const icon = document.createElement('span');
    icon.className = 'session-icon';
    icon.innerHTML = FOLDER_ICON;
    const main = document.createElement('div');
    main.className = 'session-main';
    const name = document.createElement('div');
    name.className = 'session-title';
    name.textContent = g.name;
    const path = document.createElement('div');
    path.className = 'folder-path';
    path.textContent = g.cwd || g.key;
    path.title = g.cwd || g.key;
    const m = document.createElement('div');
    m.className = 'session-meta';
    const count = document.createElement('span');
    count.className = 'folder-count';
    count.textContent = g.count + ' 条对话';
    const time = document.createElement('span');
    time.className = 'session-time';
    time.textContent = '最近更新：' + fmtSessionTime(g.latestMtime);
    m.append(count, time);
    main.append(name, path, m);
    li.append(icon, main);
    li.addEventListener('click', () => selectHistoryFolder(g));
    container.appendChild(li);
  }
}

function selectHistoryFolder(g) {
  state.selectedHistoryFolder = { key: g.key, cwd: g.cwd, name: g.name };
  for (const row of els.globalHistory.children) row.classList.toggle('selected', row.dataset.key === g.key);
  renderFolderHistory();
}

function syncSelectedFolder() {
  const sel = state.selectedHistoryFolder;
  if (!sel) return;
  const g = groupSessionsByProject(state.sessions).find((x) => x.key === sel.key);
  if (!g) {
    state.selectedHistoryFolder = null;
    return;
  }
  sel.cwd = g.cwd;
  sel.name = g.name;
}

export function applyHistoryMode() {
  for (const btn of els.historyMode.querySelectorAll('.history-mode-btn')) {
    btn.classList.toggle('active', btn.dataset.mode === state.historyMode);
  }
  els.globalSearch.placeholder = state.historyMode === 'directory' ? '搜索项目目录' : '搜索全局对话';
}

export function setHistoryMode(mode) {
  if ((mode !== 'conversation' && mode !== 'directory') || mode === state.historyMode) return;
  state.historyMode = mode;
  ipc.saveSettings({ historyMode: mode });
  applyHistoryMode();
  renderGlobalHistory();
  renderCurrentHistory();
}

export function renderGlobalHistory() {
  const q = (els.globalSearch.value || '').trim().toLowerCase();
  if (state.historyMode === 'directory') {
    let groups = groupSessionsByProject(state.sessions);
    if (q) {
      groups = groups.filter((g) => g.name.toLowerCase().includes(q) || g.cwd.toLowerCase().includes(q));
    }
    els.globalCount.textContent = String(groups.length);
    renderFolderList(els.globalHistory, groups, q ? '没有匹配的文件夹' : '暂无项目目录');
    return;
  }
  let items = state.sessions;
  if (q) {
    items = items.filter((s) => String(s.title || '').toLowerCase().includes(q) || String(s.cwd || '').toLowerCase().includes(q));
  }
  els.globalCount.textContent = String(items.length);
  renderSessionList(els.globalHistory, items, true, q ? '无匹配对话' : '暂无对话', { view: historyView.global, sig: q });
}

export async function loadHistory() {
  const data = await ipc.historyList();
  state.cwd = data.cwd;
  state.sessions = data.sessions || [];
  syncSelectedFolder();
  renderGlobalHistory();
  renderCurrentHistory();
}

async function openAsAdmin(dir) {
  const res = await ipc.openAdmin(dir);
  if (!res || !res.ok) showToast('管理员身份打开失败: ' + ((res && res.error) || '未知错误'));
}
