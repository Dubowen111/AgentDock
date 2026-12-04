import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { logEvent } from '../core/diag/logger.js';
import { showToast } from '../core/feedback.js';
import { getPromptText, setPromptText } from '../prompt/input.js';
import { activeTab, createChatTab, clearDone, markDone } from '../workspace/sessions.js';
import { chatAddUser, chatAddGroup, chatProgressEnsure, chatSetStage, chatScroll, chatAddNote } from './render.js';

export async function sendChatPrompt(tab) {
  const text = getPromptText().trim();
  if (!text) return;
  setPromptText('');
  await sendChatText(tab, text);
}

export async function sendChatText(tab, text) {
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
  tab.turnStart = Date.now();
  Promise.all([ipc.listModelVersions(), ipc.modelDefaults()]).then(([versions, defaults]) => {
    logEvent('chat', 'user', {
      text: value.slice(0, 20000),
      profile: state.activeModelName || '',
      model: (versions && versions.model) || '',
      effort: (defaults && defaults.effort) || '',
      sessionId: tab.sessionId || '',
      cwd: tab.cwd || ''
    });
  }).catch(() => {});
}

export async function sendPrompt() {
  let tab = activeTab();
  if (tab && tab.kind !== 'chat') return;
  if (!tab) tab = createChatTab(state.browsePath || state.cwd);
  await sendChatPrompt(tab);
}
