import { ipc } from '../core/ipc.js';
import { state } from '../core/state.js';
import { CHAT_STAGES } from '../core/constants.js';
import { modelIconSrc } from '../core/format.js';
import { chatMd } from './markdown.js';
import { schedulePeekSync } from '../workspace/peek.js';

export function chatScroll(tab, force) {
  if (force || tab.autoScroll) tab.log.scrollTop = tab.log.scrollHeight;
}

export function chatAddNote(tab, text) {
  const d = document.createElement('div');
  d.className = 'chat-note';
  d.textContent = text;
  tab.log.appendChild(d);
  chatScroll(tab);
}

export function chatAddCliNote(tab, text) {
  const d = document.createElement('div');
  d.className = 'chat-note chat-cli-note';
  d.textContent = text;
  tab.log.appendChild(d);
  chatScroll(tab);
}

export function chatAddUser(tab, text) {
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

export function chatAtomMarkup() {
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

export function chatProgressEnsure(tab) {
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

export function bindChatDetailsResize(details, list, grip) {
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

export function chatStagePush(tab, key, text) {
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

export function chatStageAddTool(tab, name) {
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

export function chatStageUpdateToolDesc(entry, name, inputText) {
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

export function chatSetStage(tab, key) {
  if (!tab.progress) return;
  const p = tab.progress;
  p.root.classList.remove('hidden');
  const meta = CHAT_STAGES[key] || CHAT_STAGES.thinking;
  p.head.querySelector('.chat-stage-text').textContent = meta.title;
  p.head.classList.toggle('done', key === 'done');
  p.head.classList.toggle('failed', key === 'error' || key === 'interrupted');
  schedulePeekSync(tab);
}

export function chatAddGroup(tab) {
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

export function chatAddText(tab, group) {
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

export function chatAddThinking(tab, group) {
  return document.createElement('div');
}

export function chatSetToolInput(card, input) {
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

export function chatAddToolCard(tab, container, name, id) {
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

export function chatAttachToolResult(card, text, isError) {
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

export function chatResultText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => {
    if (b.type === 'text') return b.text || '';
    if (b.type === 'image') return '[图片]';
    return '';
  }).join('\n');
}

export function chatRenderHistory(tab, events) {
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
