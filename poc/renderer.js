const chatEl = document.getElementById('chat');
const inputEl = document.getElementById('input');
const sendBtn = document.getElementById('send');
const stopBtn = document.getElementById('stop');
const listEl = document.getElementById('session-list');
const titleEl = document.getElementById('chat-title');
const modelEl = document.getElementById('model-badge');
const costEl = document.getElementById('cost-badge');

const state = {
  sessionId: null,
  newSession: true,
  busy: false,
  interrupting: false,
  autoScroll: true,
  blocks: new Map(),
  toolCards: new Map(),
  group: null
};

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function inline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function mdText(text) {
  const lines = text.split('\n');
  let out = '';
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    const s = buf.join('\n');
    if (s.trim()) out += '<p>' + inline(esc(s)).replace(/\n/g, '<br>') + '</p>';
    buf = [];
  };
  for (const line of lines) {
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flush();
      const lv = h[1].length;
      out += '<h' + lv + '>' + inline(esc(h[2])) + '</h' + lv + '>';
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      out += '<div class="li">• ' + inline(esc(line.replace(/^\s*[-*]\s+/, ''))) + '</div>';
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      flush();
      out += '<div class="li">' + inline(esc(line)) + '</div>';
    } else {
      buf.push(line);
    }
  }
  flush();
  return out;
}

function md(text) {
  const parts = String(text).split('```');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 2 === 1) {
      let body = part;
      const nl = part.indexOf('\n');
      if (nl >= 0) body = part.slice(nl + 1);
      out += '<pre class="code"><code>' + esc(body.replace(/\n$/, '')) + '</code></pre>';
    } else {
      out += mdText(part);
    }
  }
  return out;
}

function scrollBottom(force) {
  if (force || state.autoScroll) chatEl.scrollTop = chatEl.scrollHeight;
}

function addNote(text) {
  const d = document.createElement('div');
  d.className = 'note';
  d.textContent = text;
  chatEl.appendChild(d);
  scrollBottom();
}

function addUser(text) {
  const d = document.createElement('div');
  d.className = 'msg user';
  d.textContent = text;
  chatEl.appendChild(d);
  scrollBottom(true);
}

function addGroup() {
  const d = document.createElement('div');
  d.className = 'msg assistant';
  chatEl.appendChild(d);
  scrollBottom(true);
  return d;
}

function addText(group) {
  const d = document.createElement('div');
  d.className = 'text';
  group.appendChild(d);
  return d;
}

function addThinking(group) {
  const d = document.createElement('details');
  d.className = 'thinking';
  const s = document.createElement('summary');
  s.textContent = '思考过程';
  const b = document.createElement('div');
  b.className = 'thinking-body';
  d.appendChild(s);
  d.appendChild(b);
  group.appendChild(d);
  return d;
}

function setToolInput(card, input) {
  let text;
  if (typeof input === 'string') {
    try { text = JSON.stringify(JSON.parse(input), null, 2); } catch (e) { text = input; }
  } else {
    try { text = JSON.stringify(input, null, 2); } catch (e) { text = String(input); }
  }
  card.querySelector('.tool-input').textContent = text || '{}';
}

function addToolCard(group, name, id) {
  const card = document.createElement('div');
  card.className = 'tool-card';
  card.dataset.toolId = id;
  const head = document.createElement('div');
  head.className = 'tool-head';
  const dot = document.createElement('span');
  dot.className = 'tool-dot';
  const nm = document.createElement('span');
  nm.className = 'tool-name';
  nm.textContent = name;
  const st = document.createElement('span');
  st.className = 'tool-status';
  st.textContent = '运行中';
  head.appendChild(dot);
  head.appendChild(nm);
  head.appendChild(st);
  const input = document.createElement('pre');
  input.className = 'tool-input';
  input.textContent = '参数生成中…';
  const result = document.createElement('div');
  result.className = 'tool-result hidden';
  card.appendChild(head);
  card.appendChild(input);
  card.appendChild(result);
  group.appendChild(card);
  state.toolCards.set(id, card);
  scrollBottom();
  return card;
}

function attachToolResultToCard(card, text, isError) {
  card.classList.add('done');
  if (isError) card.classList.add('error');
  card.querySelector('.tool-status').textContent = isError ? '失败' : '完成';
  const box = card.querySelector('.tool-result');
  box.classList.remove('hidden');
  const pre = document.createElement('pre');
  const s = String(text == null ? '' : text);
  pre.textContent = s.length > 4000 ? s.slice(0, 4000) + '\n…' : s;
  box.appendChild(pre);
}

function resultText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map(b => {
    if (b.type === 'text') return b.text || '';
    if (b.type === 'image') return '[图片]';
    return '';
  }).join('\n');
}

function renderHistory(events) {
  let group = null;
  for (const ev of events) {
    if (ev.role === 'user') {
      addUser(ev.text);
      group = null;
      continue;
    }
    if (!group) group = addGroup();
    if (ev.role === 'assistant') {
      addText(group).innerHTML = md(ev.text);
    } else if (ev.role === 'thinking') {
      addThinking(group).querySelector('.thinking-body').textContent = ev.text;
    } else if (ev.role === 'tool') {
      const card = addToolCard(group, ev.name || 'tool', ev.id);
      setToolInput(card, ev.input);
      if (ev.result != null) attachToolResultToCard(card, ev.result, !!ev.isError);
      else card.querySelector('.tool-status').textContent = '无结果';
    }
  }
  scrollBottom(true);
}

function handleStream(ev, parentToolUseId) {
  if (!ev || parentToolUseId) return;
  if (ev.type === 'message_start') {
    state.blocks = new Map();
    state.group = addGroup();
    return;
  }
  if (ev.type === 'content_block_start') {
    if (!state.group) state.group = addGroup();
    const cb = ev.content_block || {};
    if (cb.type === 'text') {
      state.blocks.set(ev.index, { type: 'text', el: addText(state.group), text: '' });
    } else if (cb.type === 'thinking') {
      state.blocks.set(ev.index, { type: 'thinking', el: addThinking(state.group), text: '' });
    } else if (cb.type === 'tool_use') {
      const card = addToolCard(state.group, cb.name || 'tool', cb.id);
      state.blocks.set(ev.index, { type: 'tool', card, acc: '', initial: cb.input });
    } else {
      state.blocks.set(ev.index, { type: 'other' });
    }
    return;
  }
  if (ev.type === 'content_block_delta') {
    const blk = state.blocks.get(ev.index);
    if (!blk) return;
    const d = ev.delta || {};
    if (d.type === 'text_delta' && blk.type === 'text') {
      blk.text += d.text || '';
      blk.el.textContent = blk.text;
      scrollBottom();
    } else if (d.type === 'thinking_delta' && blk.type === 'thinking') {
      blk.text += d.thinking || '';
      if (blk.text) blk.el.querySelector('.thinking-body').textContent = blk.text;
      scrollBottom();
    } else if (d.type === 'input_json_delta' && blk.type === 'tool') {
      blk.acc += d.partial_json || '';
    }
    return;
  }
  if (ev.type === 'content_block_stop') {
    const blk = state.blocks.get(ev.index);
    if (!blk) return;
    if (blk.type === 'text') {
      blk.el.innerHTML = md(blk.text);
    } else if (blk.type === 'thinking') {
      if (!blk.text.trim()) blk.el.remove();
      else blk.el.querySelector('.thinking-body').textContent = blk.text;
    } else if (blk.type === 'tool') {
      if (blk.acc.trim()) setToolInput(blk.card, blk.acc);
      else if (blk.initial) setToolInput(blk.card, blk.initial);
      else setToolInput(blk.card, '{}');
    }
    scrollBottom();
    return;
  }
  if (ev.type === 'message_stop') {
    scrollBottom();
  }
}

function handleUserMsg(msg) {
  if (msg.parent_tool_use_id) return;
  const c = msg.message && msg.message.content;
  if (!Array.isArray(c)) return;
  for (const b of c) {
    if (b.type !== 'tool_result') continue;
    const card = state.toolCards.get(b.tool_use_id);
    if (card) attachToolResultToCard(card, resultText(b.content), !!b.is_error);
  }
  scrollBottom();
}

function updateButtons() {
  sendBtn.disabled = state.busy;
  stopBtn.disabled = !state.busy;
  if (!state.busy) stopBtn.textContent = '停止';
}

function handleResult(msg) {
  const wasInterrupting = state.interrupting;
  state.interrupting = false;
  state.busy = false;
  state.group = null;
  updateButtons();
  if (typeof msg.total_cost_usd === 'number') costEl.textContent = '$' + msg.total_cost_usd.toFixed(4);
  if (wasInterrupting) addNote('已中断');
  else if (msg.is_error) addNote('执行出错：' + String(msg.result || msg.subtype || '未知错误').slice(0, 200));
  scrollBottom();
  refreshSessions();
}

function handleExit(ev) {
  const wasBusy = state.busy;
  state.busy = false;
  state.interrupting = false;
  updateButtons();
  if (wasBusy && !ev.silent) addNote('会话进程已退出（code ' + ev.code + '）');
  refreshSessions();
}

function handleInterrupted(ev) {
  state.busy = false;
  state.interrupting = false;
  updateButtons();
  addNote(ev.killed ? '已强制停止' : '已中断');
  refreshSessions();
}

function handleSystem(msg) {
  if (msg.subtype === 'init' && msg.model) modelEl.textContent = msg.model;
}

function handleMsg(msg) {
  if (!msg) return;
  if (msg.type === 'system') handleSystem(msg);
  else if (msg.type === 'stream_event') handleStream(msg.event, msg.parent_tool_use_id);
  else if (msg.type === 'user') handleUserMsg(msg);
  else if (msg.type === 'result') handleResult(msg);
}

window.poc.onEvent(ev => {
  if (!ev) return;
  if (ev.kind === 'msg') handleMsg(ev.data);
  else if (ev.kind === 'proc' || ev.kind === 'session') {
    if (ev.sessionId) state.sessionId = ev.sessionId;
  } else if (ev.kind === 'exit') handleExit(ev);
  else if (ev.kind === 'interrupted') handleInterrupted(ev);
  else if (ev.kind === 'error') addNote('错误：' + ev.message);
});

function pad(n) {
  return n < 10 ? '0' + n : String(n);
}

function fmtTime(ms) {
  const d = new Date(ms);
  const diff = (Date.now() - ms) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

async function refreshSessions() {
  const list = await window.poc.listSessions();
  listEl.innerHTML = '';
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'side-empty';
    empty.textContent = '还没有对话';
    listEl.appendChild(empty);
    return;
  }
  for (const s of list) {
    const item = document.createElement('div');
    item.className = 'session-item' + (s.id === state.sessionId ? ' active' : '');
    const t = document.createElement('div');
    t.className = 'session-title';
    t.textContent = s.title;
    const m = document.createElement('div');
    m.className = 'session-time';
    m.textContent = fmtTime(s.mtime) + (s.live ? ' · 进行中' : '');
    item.appendChild(t);
    item.appendChild(m);
    item.addEventListener('click', () => openSession(s.id));
    listEl.appendChild(item);
  }
}

async function send() {
  const text = inputEl.value.trim();
  if (!text || state.busy) return;
  state.busy = true;
  state.interrupting = false;
  updateButtons();
  addUser(text);
  if (titleEl.textContent === '新对话') titleEl.textContent = text.slice(0, 30);
  inputEl.value = '';
  inputEl.style.height = 'auto';
  scrollBottom(true);
  const payload = { text, sessionId: state.sessionId, newSession: state.newSession };
  state.newSession = false;
  const res = await window.poc.send(payload);
  if (!res || !res.ok) {
    state.busy = false;
    updateButtons();
    addNote('发送失败：' + ((res && res.error) || '未知错误'));
    return;
  }
  if (res.sessionId) state.sessionId = res.sessionId;
  refreshSessions();
}

async function stop() {
  if (!state.busy) return;
  state.interrupting = true;
  stopBtn.disabled = true;
  stopBtn.textContent = '停止中…';
  await window.poc.interrupt();
}

async function newChat() {
  await window.poc.reset();
  state.sessionId = null;
  state.newSession = true;
  state.busy = false;
  state.interrupting = false;
  state.group = null;
  state.blocks = new Map();
  state.toolCards = new Map();
  state.autoScroll = true;
  chatEl.innerHTML = '';
  titleEl.textContent = '新对话';
  modelEl.textContent = '-';
  costEl.textContent = '';
  updateButtons();
  await refreshSessions();
  inputEl.focus();
}

async function openSession(id) {
  if (state.busy) {
    addNote('请先停止当前对话');
    return;
  }
  await window.poc.reset();
  state.sessionId = id;
  state.newSession = false;
  state.interrupting = false;
  state.group = null;
  state.blocks = new Map();
  state.toolCards = new Map();
  state.autoScroll = true;
  chatEl.innerHTML = '';
  modelEl.textContent = '-';
  costEl.textContent = '';
  const events = await window.poc.history(id);
  renderHistory(events);
  let title = '';
  for (const ev of events) {
    if (ev.role === 'user' && ev.text.trim()) {
      title = ev.text.trim().slice(0, 30);
      break;
    }
  }
  titleEl.textContent = title || '对话';
  updateButtons();
  await refreshSessions();
  inputEl.focus();
}

sendBtn.addEventListener('click', send);
stopBtn.addEventListener('click', stop);
document.getElementById('new-chat').addEventListener('click', newChat);

inputEl.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
});

inputEl.addEventListener('input', () => {
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 180) + 'px';
});

chatEl.addEventListener('scroll', () => {
  state.autoScroll = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 60;
});

async function init() {
  updateButtons();
  const list = await window.poc.listSessions();
  if (list.length) {
    await openSession(list[0].id);
  } else {
    await refreshSessions();
    inputEl.focus();
  }
}

init();
