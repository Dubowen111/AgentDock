const { app, BrowserWindow, ipcMain } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const CWD = 'C:/MY_Code/MyClaudeCli';
const PROJECT_DIR = path.join(os.homedir(), '.claude', 'projects', CWD.replace(/[^a-zA-Z0-9]/g, '-'));
const SESSIONS_FILE = path.join(__dirname, 'sessions.json');

let win = null;
let proc = null;
let buf = '';
let sessionId = null;
let interruptPending = false;
let interruptTimer = null;

function findClaude() {
  const local = process.env.LOCALAPPDATA || '';
  const candidates = [
    'C:/Program Files/nodejs/node_modules/@anthropic-ai/claude-code/bin/claude.exe',
    path.join(local, 'Programs', 'claude', 'claude.exe'),
    path.join(os.homedir(), '.local', 'bin', 'claude.exe')
  ];
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch (e) {}
  }
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const p = path.join(dir, 'claude.exe');
    try { if (fs.existsSync(p)) return p; } catch (e) {}
  }
  return null;
}

function sendEvent(kind, data) {
  if (win && !win.isDestroyed()) win.webContents.send('poc:event', Object.assign({ kind }, data || {}));
}

function rememberSession(id) {
  if (!id) return;
  let ids = [];
  try { ids = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8')); } catch (e) {}
  if (!Array.isArray(ids)) ids = [];
  if (ids.indexOf(id) < 0) {
    ids.unshift(id);
    try { fs.writeFileSync(SESSIONS_FILE, JSON.stringify(ids.slice(0, 200), null, 2)); } catch (e) {}
  }
}

function killProc() {
  clearTimeout(interruptTimer);
  interruptTimer = null;
  interruptPending = false;
  const p = proc;
  if (!p) return;
  p.intentional = true;
  proc = null;
  try { p.stdin.end(); } catch (e) {}
  try { p.kill(); } catch (e) {}
}

function spawnClaude(resumeId) {
  killProc();
  buf = '';
  const cli = findClaude();
  if (!cli) {
    sendEvent('error', { message: '未找到 claude 可执行文件' });
    return;
  }
  const args = [
    '-p',
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--include-partial-messages',
    '--verbose',
    '--permission-mode', 'auto'
  ];
  if (resumeId) {
    args.push('--resume', resumeId);
    sessionId = resumeId;
  } else {
    const id = crypto.randomUUID();
    args.push('--session-id', id);
    sessionId = id;
    rememberSession(id);
  }
  const p = spawn(cli, args, { cwd: CWD, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  proc = p;
  sendEvent('proc', { sessionId });
  p.stdout.on('data', d => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch (e) { continue; }
      if (msg.type === 'system' && msg.subtype === 'init' && msg.session_id) {
        if (msg.session_id !== sessionId) {
          sessionId = msg.session_id;
          rememberSession(sessionId);
          sendEvent('session', { sessionId });
        }
      }
      if (msg.type === 'result' && interruptPending) {
        interruptPending = false;
        clearTimeout(interruptTimer);
        interruptTimer = null;
      }
      sendEvent('msg', { data: msg });
    }
  });
  p.stderr.on('data', d => sendEvent('stderr', { text: d.toString('utf8') }));
  p.on('error', err => {
    if (proc === p) proc = null;
    sendEvent('error', { message: err.message });
    sendEvent('exit', { code: -1, silent: false });
  });
  p.on('exit', code => {
    if (proc === p) proc = null;
    clearTimeout(interruptTimer);
    interruptTimer = null;
    interruptPending = false;
    sendEvent('exit', { code, silent: !!p.intentional });
  });
}

function readTitle(full, size) {
  const fd = fs.openSync(full, 'r');
  try {
    const headLen = Math.min(size, 262144);
    const head = Buffer.alloc(headLen);
    fs.readSync(fd, head, 0, headLen, 0);
    const tailLen = Math.min(size, 262144);
    const tail = Buffer.alloc(tailLen);
    fs.readSync(fd, tail, 0, tailLen, size - tailLen);
    let title = '';
    for (const line of tail.toString('utf8').split('\n')) {
      if (line.indexOf('"type":"ai-title"') < 0) continue;
      try {
        const o = JSON.parse(line);
        if (o.aiTitle) title = o.aiTitle;
      } catch (e) {}
    }
    if (title) return title;
    for (const line of head.toString('utf8').split('\n')) {
      if (line.indexOf('"type":"user"') < 0) continue;
      try {
        const o = JSON.parse(line);
        if (o.isMeta || o.isSidechain) continue;
        const c = o.message && o.message.content;
        let t = '';
        if (typeof c === 'string') t = c;
        else if (Array.isArray(c)) {
          const b = c.find(x => x.type === 'text');
          if (b) t = b.text;
        }
        t = (t || '').trim();
        if (t) return t.slice(0, 40);
      } catch (e) {}
    }
    return '';
  } finally {
    fs.closeSync(fd);
  }
}

function listSessions() {
  let ids = [];
  try { ids = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8')); } catch (e) {}
  if (!Array.isArray(ids)) return [];
  const out = [];
  for (const id of ids) {
    const full = path.join(PROJECT_DIR, id + '.jsonl');
    let st;
    try { st = fs.statSync(full); } catch (e) { continue; }
    let title = '';
    try { title = readTitle(full, st.size); } catch (e) {}
    out.push({
      id,
      title: title || '新对话',
      mtime: st.mtimeMs,
      live: !!(proc && sessionId === id)
    });
  }
  out.sort((a, b) => b.mtime - a.mtime);
  return out;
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

function readHistory(id) {
  const full = path.join(PROJECT_DIR, id + '.jsonl');
  let raw = '';
  try { raw = fs.readFileSync(full, 'utf8'); } catch (e) { return []; }
  const events = [];
  const toolResults = new Map();
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    let o;
    try { o = JSON.parse(line); } catch (e) { continue; }
    if (o.isSidechain) continue;
    if (o.type === 'user') {
      if (o.isMeta) continue;
      const c = o.message && o.message.content;
      if (typeof c === 'string') {
        if (c.trim()) events.push({ role: 'user', text: c });
      } else if (Array.isArray(c)) {
        for (const b of c) {
          if (b.type === 'text') {
            const t = b.text || '';
            if (t.trim() && !/^<(command-name|local-command|system-reminder)/.test(t.trim()) && !/^\[Request interrupted by user/.test(t.trim())) {
              events.push({ role: 'user', text: t });
            }
          } else if (b.type === 'tool_result') {
            toolResults.set(b.tool_use_id, { text: resultText(b.content), isError: !!b.is_error });
          } else if (b.type === 'image') {
            events.push({ role: 'user', text: '[图片]' });
          }
        }
      }
    } else if (o.type === 'assistant') {
      const c = o.message && o.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (b.type === 'text') {
          if ((b.text || '').trim()) events.push({ role: 'assistant', text: b.text });
        } else if (b.type === 'thinking') {
          if ((b.thinking || '').trim()) events.push({ role: 'thinking', text: b.thinking });
        } else if (b.type === 'tool_use') {
          events.push({ role: 'tool', id: b.id, name: b.name, input: b.input });
        }
      }
    }
  }
  for (const ev of events) {
    if (ev.role !== 'tool') continue;
    const r = toolResults.get(ev.id);
    if (r) { ev.result = r.text; ev.isError = r.isError; }
  }
  return events.slice(-400);
}

ipcMain.handle('poc:list', () => listSessions());

ipcMain.handle('poc:history', (e, id) => {
  if (!id || typeof id !== 'string' || id.indexOf('..') >= 0) return [];
  return readHistory(id);
});

ipcMain.handle('poc:reset', () => {
  killProc();
  sessionId = null;
  return { ok: true };
});

ipcMain.handle('poc:send', (e, payload) => {
  const text = String((payload && payload.text) || '').trim();
  if (!text) return { ok: false, error: '空消息' };
  const newSession = !!(payload && payload.newSession);
  const want = newSession ? null : ((payload && payload.sessionId) || null);
  if (newSession) {
    spawnClaude(null);
  } else if (!proc || (want && want !== sessionId)) {
    spawnClaude(want || sessionId);
  }
  if (!proc) return { ok: false, error: '无法启动 claude' };
  const line = JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } });
  try {
    proc.stdin.write(line + '\n');
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true, sessionId };
});

ipcMain.handle('poc:interrupt', () => {
  if (!proc) return { ok: false };
  interruptPending = true;
  try {
    proc.stdin.write(JSON.stringify({
      type: 'control_request',
      request_id: 'int_' + Date.now(),
      request: { subtype: 'interrupt' }
    }) + '\n');
  } catch (e) {}
  clearTimeout(interruptTimer);
  interruptTimer = setTimeout(() => {
    interruptTimer = null;
    interruptPending = false;
    if (!proc) return;
    const sid = sessionId;
    killProc();
    sendEvent('interrupted', { sessionId: sid, killed: true });
  }, 3000);
  return { ok: true };
});

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'Claude 聊天 PoC',
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.setName('ClaudeChatPoC');
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  killProc();
  app.quit();
});

app.on('before-quit', killProc);
