import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';

let peekCloseTimer = null;

export function peekTitleText(tab) {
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

export function peekPayload(tab) {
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
export function schedulePeekSync(tab, delay) {
  if (!state.peek.open || state.peek.tab !== tab) return;
  clearTimeout(peekSyncTimers[tab.clientId]);
  peekSyncTimers[tab.clientId] = setTimeout(() => {
    delete peekSyncTimers[tab.clientId];
    if (state.peek.open && state.peek.tab === tab) ipc.windowPeek(true, peekPayload(tab));
  }, delay == null ? 250 : delay);
}

export async function openPeek(tab) {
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

export async function closePeek() {
  clearTimeout(peekCloseTimer);
  state.peek.tab = null;
  if (!state.peek.open) return;
  state.peek.open = false;
  await ipc.windowPeek(false);
}

export function schedulePeekClose() {
  clearTimeout(peekCloseTimer);
  peekCloseTimer = setTimeout(() => closePeek(), 300);
}

export function cancelPeekClose() {
  clearTimeout(peekCloseTimer);
}
