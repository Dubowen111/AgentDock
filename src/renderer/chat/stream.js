import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { logEvent } from '../core/diag/logger.js';
import { CHAT_STAGES } from '../core/constants.js';
import { chatScroll, chatAddNote, chatAddGroup, chatAddText, chatAddThinking, chatProgressEnsure, chatStagePush, chatStageAddTool, chatStageUpdateToolDesc, chatSetStage, chatSetToolInput, chatAddToolCard, chatAttachToolResult, chatResultText } from './render.js';
import { chatMd } from './markdown.js';
import { schedulePeekSync } from '../workspace/peek.js';
import { markDone, clearDone } from '../workspace/sessions.js';

function chatShowFatal(tab, text) {
  tab.busy = false;
  tab.interrupting = false;
  markDone(tab);
  chatSetStage(tab, 'error');
  chatStagePush(tab, 'error', CHAT_STAGES.error.title + '：' + CHAT_STAGES.error.desc);
  const raw = String(text || '').trim();
  if (raw) chatStagePush(tab, 'error-raw', raw.slice(-1200));
  chatScroll(tab);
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
    const toolCount = tab.toolCards.size;
    const costMs = tab.turnStart ? Date.now() - tab.turnStart : 0;
    tab.busy = false;
    if (msg.interrupted || tab.interrupting) {
      tab.interrupting = false;
      chatSetStage(tab, 'interrupted');
      chatAddNote(tab, '已中断');
      logEvent('chat', 'error', { type: 'interrupted', ms: costMs });
    } else if (msg.is_error) {
      chatSetStage(tab, 'error');
      chatAddNote(tab, '执行出错：' + String(msg.result || msg.subtype || '未知错误').slice(0, 200));
      chatStagePush(tab, 'error-raw', String(msg.result || msg.subtype || '未知错误').slice(0, 800));
      logEvent('chat', 'error', { type: 'result-error', text: String(msg.result || msg.subtype || '').slice(0, 20000), ms: costMs });
    } else {
      chatSetStage(tab, 'done');
      chatStagePush(tab, 'done', CHAT_STAGES.done.title + '：' + CHAT_STAGES.done.desc);
      let total = 0;
      if (wasBusy && msg.usage && typeof msg.usage === 'object') {
        const u = msg.usage;
        total = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
        chatAddNote(tab, (total / 1000000).toFixed(4) + 'M tokens');
      }
      logEvent('chat', 'reply', { text: String(msg.result || '').slice(0, 20000), toolCount, ms: costMs, tokens: total });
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
    const wasBusy = tab.busy;
    tab.busy = false;
    tab.interrupting = false;
    if (wasBusy) {
      if (!ev.silent && ev.code !== 0) {
        chatShowFatal(tab, tab.stderrText || ('claude 进程异常退出（code ' + ev.code + '）'));
      } else if (!ev.silent) {
        chatAddNote(tab, '会话进程已退出（code ' + ev.code + '）');
        chatSetStage(tab, 'interrupted');
      } else {
        chatSetStage(tab, 'interrupted');
      }
    }
    markDone(tab);
  } else if (ev.kind === 'interrupted') {
    tab.interrupting = false;
    tab.busy = false;
    markDone(tab);
    chatSetStage(tab, 'interrupted');
    chatAddNote(tab, ev.killed ? '已强制停止' : '已中断');
    logEvent('chat', 'error', { type: ev.killed ? 'force-stopped' : 'interrupted' });
  } else if (ev.kind === 'error') {
    tab.busy = false;
    chatSetStage(tab, 'error');
    chatAddNote(tab, '错误：' + ev.message);
    logEvent('chat', 'error', { type: 'spawn', text: String(ev.message || '').slice(0, 20000) });
  } else if (ev.kind === 'fatal') {
    if (tab.stderrNote) {
      tab.stderrNote.remove();
      tab.stderrNote = null;
    }
    chatShowFatal(tab, ev.text);
    logEvent('chat', 'error', { type: 'fatal', text: String(ev.text || '').slice(0, 20000) });
  }
});
