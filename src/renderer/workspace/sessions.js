import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { baseName, fmtSessionTime, projectKeyOf } from '../core/format.js';
import { showToast } from '../core/feedback.js';
import { buildGreetingPage } from './welcome.js';
import { peekTitleText, schedulePeekSync, openPeek, closePeek } from './peek.js';
import { chatRenderHistory } from '../chat/render.js';
import { showContextMenu } from '../ui/context-menu.js';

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

export function renderSessionList(container, items, showDir, emptyText) {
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

export function renderGlobalHistory() {
  const q = (els.globalSearch.value || '').trim().toLowerCase();
  let items = state.sessions;
  if (q) {
    items = items.filter((s) => String(s.title || '').toLowerCase().includes(q) || String(s.cwd || '').toLowerCase().includes(q));
  }
  els.globalCount.textContent = String(items.length);
  renderSessionList(els.globalHistory, items.slice(0, 120), true, q ? '无匹配对话' : '暂无对话');
}

export async function loadHistory() {
  const data = await ipc.historyList();
  state.cwd = data.cwd;
  state.sessions = data.sessions || [];
  renderGlobalHistory();
  renderCurrentHistory();
}

async function openAsAdmin(dir) {
  const res = await ipc.openAdmin(dir);
  if (!res || !res.ok) showToast('管理员身份打开失败: ' + ((res && res.error) || '未知错误'));
}
