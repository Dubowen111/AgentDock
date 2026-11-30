const { app, BrowserWindow, ipcMain, screen, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, execFileSync } = require('child_process');
const crypto = require('crypto');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const QUICK_FILE = path.join(__dirname, 'quick-commands.json');
const SKILLS_DIR = path.join(CLAUDE_DIR, 'skills');

const OLD_DATA_DIR = path.join(app.getPath('appData'), 'my-claude-cli');
const NEW_DATA_DIR = path.join(app.getPath('appData'), 'inkdesk');
if (!fs.existsSync(NEW_DATA_DIR) && fs.existsSync(OLD_DATA_DIR)) {
  try {
    fs.mkdirSync(NEW_DATA_DIR, { recursive: true });
    for (const item of ['settings.json', 'attachments', 'model-icons']) {
      const src = path.join(OLD_DATA_DIR, item);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(NEW_DATA_DIR, item), { recursive: true });
    }
  } catch (err) {}
}

let mainWindow = null;

try {
  if (readSettings().lowMemory !== false) {
    app.commandLine.appendSwitch('enable-low-end-device-mode');
    app.disableHardwareAcceleration();
  }
} catch (err) {}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function normKey(value) {
  return String(value).toLowerCase().replace(/[\s_\-.:\\/]/g, '');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 620,
    frame: false,
    icon: path.join(__dirname, 'app-icon.png'),
    backgroundColor: '#f3f4f8',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });
  mainWindow.loadFile('index.html');
  mainWindow.on('maximize', () => sendToRenderer('window:maximized', true));
  mainWindow.on('unmaximize', () => sendToRenderer('window:maximized', false));
  mainWindow.on('resize', () => {
    if (!mainWindow || !compactSide || mainWindow.isMaximized() || peeking) return;
    clearTimeout(resizeSnapTimer);
    resizeSnapTimer = setTimeout(() => {
      if (!mainWindow || !compactSide || snapGuard || mainWindow.isMaximized() || peeking) return;
      const bounds = mainWindow.getBounds();
      const display = screen.getDisplayMatching(bounds);
      const area = display.workArea;
      const full = display.bounds;
      const { min, max } = compactRange();
      const width = Math.min(max, Math.max(min, bounds.width));
      const x = compactSide === 'left' ? full.x : full.x + full.width - width;
      saveCompactWidth(width);
      if (bounds.x === x && bounds.y === area.y && bounds.width === width && bounds.height === area.height) {
        syncAppbar();
        return;
      }
      snapGuard = true;
      mainWindow.setBounds({ x, y: area.y, width, height: area.height });
      syncAppbar();
      setTimeout(() => {
        snapGuard = false;
      }, 250);
    }, 220);
  });
  mainWindow.on('closed', () => {
    stopFullscreenWatcher();
    stopAppbar();
    closePeekWindow();
    mainWindow = null;
  });
  startFullscreenWatcher();
}

function findClaude() {
  const home = os.homedir();
  const fixed = [
    'C:/Program Files/nodejs/node_modules/@anthropic-ai/claude-code/bin/claude.exe',
    path.join(home, '.local', 'bin', 'claude.exe'),
    path.join(home, '.local', 'bin', 'claude.cmd'),
    path.join(home, 'AppData', 'Local', 'Programs', 'claude', 'claude.exe')
  ];
  for (const p of fixed) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (err) {}
  }
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const names = ['claude.exe', 'claude.cmd', 'claude.bat', 'claude'];
  for (const dir of dirs) {
    for (const name of names) {
      const p = path.join(dir, name);
      try {
        if (fs.existsSync(p)) return p;
      } catch (err) {}
    }
  }
  return null;
}

function attachmentDir() {
  const custom = String((readSettings().shotDir || '')).trim();
  const dir = custom || path.join(app.getPath('userData'), 'attachments');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function settingsFile() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {};
  } catch (err) {
    return {};
  }
}

let normalBounds = null;
let compactKeepTimer = null;
let compactSide = null;
let snapGuard = false;
let saveWidthTimer = null;
let resizeSnapTimer = null;
let otherFullscreen = false;
let hiddenForFullscreen = false;
let fullscreenProc = null;
let appbarProc = null;
let appbarWidth = 0;
let peekBounds = null;
let peekWidth = 0;
let peeking = false;
let peekWin = null;
let peekLoaded = false;
let peekPendingInit = null;

function sendToPeek(channel, payload) {
  if (peekWin && !peekWin.isDestroyed()) {
    peekWin.webContents.send(channel, payload);
  }
}

function closePeekWindow() {
  if (peekWin && !peekWin.isDestroyed()) {
    peekWin.destroy();
  }
  peekWin = null;
  peekLoaded = false;
  peekPendingInit = null;
}

function compactRange() {
  const ranges = readSettings().layoutRanges || {};
  const range = ranges.compactWidth || {};
  let min = Number.isFinite(Number(range.min)) ? Math.round(Number(range.min)) : 1;
  let max = Number.isFinite(Number(range.max)) ? Math.round(Number(range.max)) : 600;
  min = Math.max(1, Math.min(1200, min));
  max = Math.max(min, Math.min(1200, max));
  return { min, max };
}

function readCompactWidth() {
  const { min, max } = compactRange();
  const width = Number(readSettings().compactWidth);
  if (!Number.isFinite(width)) return Math.min(max, Math.max(min, 150));
  return Math.min(max, Math.max(min, Math.round(width)));
}

function saveCompactWidth(width) {
  clearTimeout(saveWidthTimer);
  saveWidthTimer = setTimeout(() => {
    try {
      const data = Object.assign(readSettings(), { compactWidth: width });
      fs.writeFileSync(settingsFile(), JSON.stringify(data, null, 2));
    } catch (err) {}
  }, 300);
}

function stopAppbar() {
  const proc = appbarProc;
  appbarProc = null;
  appbarWidth = 0;
  if (!proc) return;
  try {
    proc.stdin.write('REMOVE\n');
    proc.stdin.end();
  } catch (err) {}
  const timer = setTimeout(() => {
    try { proc.kill(); } catch (err) {}
  }, 1200);
  if (timer.unref) timer.unref();
}

function syncAppbar() {
  if (!mainWindow || mainWindow.isDestroyed() || !compactSide || process.platform !== 'win32') {
    stopAppbar();
    return;
  }
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const width = Math.max(1, Math.round((peeking && peekBounds ? peekBounds.width : bounds.width) * display.scaleFactor));
  if (appbarProc) {
    if (appbarWidth !== width) {
      try {
        appbarProc.stdin.write('SET ' + width + '\n');
      } catch (err) {}
      appbarWidth = width;
    }
    return;
  }
  const script = path.join(__dirname, 'appbar.ps1');
  if (!fs.existsSync(script)) return;
  let hwnd = '0';
  try {
    const buf = mainWindow.getNativeWindowHandle();
    hwnd = buf.length === 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
  } catch (err) {}
  let proc;
  try {
    proc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, String(width), compactSide === 'right' ? '2' : '0', hwnd, String(process.pid)], { windowsHide: true });
  } catch (err) {
    return;
  }
  appbarProc = proc;
  appbarWidth = width;
  proc.stdout.on('data', () => {});
  proc.stderr.on('data', () => {});
  proc.on('error', () => {
    if (appbarProc === proc) {
      appbarProc = null;
      appbarWidth = 0;
    }
  });
  proc.on('exit', () => {
    if (appbarProc === proc) {
      appbarProc = null;
      appbarWidth = 0;
    }
  });
}

function appbarHold(hold) {
  if (!appbarProc) return;
  try {
    appbarProc.stdin.write(hold ? 'SUSPEND\n' : 'RESUME\n');
  } catch (err) {}
}

function stopFullscreenWatcher() {
  if (fullscreenProc) {
    const proc = fullscreenProc;
    fullscreenProc = null;
    try {
      proc.kill();
    } catch (err) {}
  }
  otherFullscreen = false;
  hiddenForFullscreen = false;
}

function applyFullscreenState() {
  if (!mainWindow || mainWindow.isDestroyed() || !compactSide) return;
  if (otherFullscreen) {
    if (!hiddenForFullscreen && mainWindow.isVisible() && !mainWindow.isMinimized()) {
      hiddenForFullscreen = true;
      mainWindow.hide();
    }
    return;
  }
  if (hiddenForFullscreen) {
    hiddenForFullscreen = false;
    if (!mainWindow.isMinimized()) {
      mainWindow.showInactive();
      mainWindow.setAlwaysOnTop(true);
    }
  }
}

function startFullscreenWatcher() {
  stopFullscreenWatcher();
  if (process.platform !== 'win32' || !mainWindow || mainWindow.isDestroyed()) return;
  const script = path.join(__dirname, 'fullscreen-monitor.ps1');
  if (!fs.existsSync(script)) return;
  let hwnd = '0';
  try {
    const buf = mainWindow.getNativeWindowHandle();
    hwnd = buf.length === 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
  } catch (err) {}
  let proc;
  try {
    proc = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, String(process.pid), hwnd],
      { windowsHide: true }
    );
  } catch (err) {
    return;
  }
  fullscreenProc = proc;
  let buffer = '';
  proc.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line !== 'FS 0' && line !== 'FS 1') continue;
      otherFullscreen = line === 'FS 1';
      applyFullscreenState();
    }
  });
  proc.stderr.on('data', () => {});
  proc.on('error', () => {
    if (fullscreenProc === proc) fullscreenProc = null;
  });
  proc.on('exit', () => {
    if (fullscreenProc !== proc) return;
    fullscreenProc = null;
    if (hiddenForFullscreen) {
      hiddenForFullscreen = false;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.showInactive();
        if (compactSide) mainWindow.setAlwaysOnTop(true);
      }
    }
  });
}

ipcMain.handle('window:minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
});

ipcMain.handle('window:toggle-max', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});

ipcMain.handle('window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});

ipcMain.handle('window:compact', (event, side) => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  closePeekWindow();
  peekBounds = null;
  peekWidth = 0;
  peeking = false;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  if (side === 'left' || side === 'right') {
    if (!normalBounds) normalBounds = mainWindow.getBounds();
    const display = screen.getDisplayMatching(mainWindow.getBounds());
    const area = display.workArea;
    const full = display.bounds;
    const range = compactRange();
    const width = readCompactWidth();
    const x = side === 'left' ? full.x : full.x + full.width - width;
    compactSide = side;
    snapGuard = true;
    mainWindow.setMinimumSize(range.min, 400);
    mainWindow.setBounds({ x, y: area.y, width, height: area.height });
    mainWindow.setResizable(true);
    mainWindow.setMovable(false);
    mainWindow.setAlwaysOnTop(true);
    syncAppbar();
    setTimeout(() => {
      snapGuard = false;
    }, 300);
    if (!compactKeepTimer) {
      compactKeepTimer = setInterval(() => {
        if (mainWindow && !mainWindow.isDestroyed() && !otherFullscreen && !mainWindow.isAlwaysOnTop()) {
          mainWindow.setAlwaysOnTop(true);
        }
      }, 1500);
    }
    return { ok: true, compact: true };
  }
  if (compactKeepTimer) {
    clearInterval(compactKeepTimer);
    compactKeepTimer = null;
  }
  compactSide = null;
  stopAppbar();
  if (hiddenForFullscreen) {
    hiddenForFullscreen = false;
    mainWindow.show();
  }
  snapGuard = true;
  mainWindow.setAlwaysOnTop(false);
  mainWindow.setResizable(true);
  mainWindow.setMovable(true);
  mainWindow.setMinimumSize(980, 620);
  setTimeout(() => {
    snapGuard = false;
  }, 300);
  if (normalBounds) {
    mainWindow.setBounds(normalBounds);
    normalBounds = null;
  }
  return { ok: true, compact: false };
});

ipcMain.handle('window:peek', (event, open, payload) => {
  if (!mainWindow || mainWindow.isDestroyed() || !compactSide) return { ok: false };
  if (open) {
    const bounds = mainWindow.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    const st = readSettings();
    const cfgW = Number(st.peekWidth);
    const cfgH = Number(st.peekHeight);
    const width = Number.isFinite(cfgW) ? Math.max(240, Math.min(1200, cfgW)) : Math.max(240, Math.min(720, area.width - bounds.width - 24));
    const height = Number.isFinite(cfgH) ? Math.max(200, Math.min(1000, cfgH)) : Math.max(200, Math.round(area.height / 2));
    let x = compactSide === 'left' ? bounds.x + bounds.width : bounds.x - width;
    x = Math.max(area.x, Math.min(x, area.x + area.width - width));
    const topOffset = payload && payload.topOffset ? Math.round(payload.topOffset) : 24;
    const bottomOffset = payload && payload.bottomOffset ? Math.round(payload.bottomOffset) : topOffset + 49;
    let y = bounds.y + topOffset;
    if (y + height > area.y + area.height) {
      y = bounds.y + bottomOffset - height;
    }
    y = Math.min(area.y + area.height - height, Math.max(area.y, y));
    if (peekWin && !peekWin.isDestroyed()) {
      peekWin.setBounds({ x, y, width, height });
      if (peekLoaded) {
        sendToPeek('peek:init', payload);
      } else {
        peekPendingInit = payload;
      }
      if (!peekWin.isVisible()) peekWin.showInactive();
      return { ok: true };
    }
    peekPendingInit = payload;
    peekLoaded = false;
    peekWin = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      resizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      backgroundColor: '#ffffff',
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
        backgroundThrottling: false
      }
    });
    peekWin.loadFile('peek.html');
    peekWin.on('closed', () => {
      if (peekWin === null) return;
      peekWin = null;
      peekLoaded = false;
      peekPendingInit = null;
      sendToRenderer('peek:closed', true);
    });
    return { ok: true };
  }
  closePeekWindow();
  return { ok: true };
});

ipcMain.on('peek:ready', () => {
  peekLoaded = true;
  if (peekWin && !peekWin.isDestroyed() && !peekWin.isVisible()) {
    peekWin.showInactive();
  }
  if (peekPendingInit) {
    sendToPeek('peek:init', peekPendingInit);
    peekPendingInit = null;
  }
});

ipcMain.on('peek:hover', (event, inside) => {
  sendToRenderer('peek:hover', inside);
});

ipcMain.on('peek:title', (event, title) => {
  sendToPeek('peek:title', title);
});

ipcMain.on('peek:submit', (event, text) => {
  const value = String(text || '');
  if (value.trim()) sendToRenderer('peek:submit', value);
});

ipcMain.handle('settings:load', () => readSettings());

function writeSettings(patch) {
  const data = Object.assign(readSettings(), patch || {});
  fs.writeFileSync(settingsFile(), JSON.stringify(data, null, 2));
  return data;
}

ipcMain.handle('settings:save', (event, patch) => writeSettings(patch));

ipcMain.handle('history:list', () => listAllSessions());

function projectKeyOf(cwd) {
  return String(cwd || '').replace(/[^a-zA-Z0-9]/g, '-');
}

function projectsRoot() {
  return path.join(CLAUDE_DIR, 'projects');
}

function readSessionMeta(full, size) {
  let title = '';
  let cwd = '';
  let headText = '';
  try {
    const fd = fs.openSync(full, 'r');
    try {
      const hl = Math.min(size, 262144);
      const head = Buffer.alloc(hl);
      fs.readSync(fd, head, 0, hl, 0);
      headText = head.toString('utf8');
      const tl = Math.min(size, 262144);
      const tail = Buffer.alloc(tl);
      fs.readSync(fd, tail, 0, tl, size - tl);
      const tailText = tail.toString('utf8');
      for (const line of tailText.split('\n')) {
        if (line.indexOf('"type":"ai-title"') < 0) continue;
        try {
          const o = JSON.parse(line);
          if (o.aiTitle) title = o.aiTitle;
        } catch (err) {}
      }
      for (const line of headText.split('\n')) {
        if (cwd) break;
        if (line.indexOf('"cwd"') < 0) continue;
        try {
          const o = JSON.parse(line);
          if (o.cwd) cwd = o.cwd;
        } catch (err) {}
      }
      if (!title) {
        for (const line of headText.split('\n')) {
          if (line.indexOf('"type":"user"') < 0) continue;
          try {
            const o = JSON.parse(line);
            if (o.isMeta || o.isSidechain) continue;
            const c = o.message && o.message.content;
            let t = '';
            if (typeof c === 'string') t = c;
            else if (Array.isArray(c)) {
              const b = c.find((x) => x.type === 'text');
              if (b) t = b.text;
            }
            t = String(t).trim();
            if (t && !/^<(command-name|local-command|system-reminder)/.test(t)) {
              title = t.slice(0, 40);
              break;
            }
          } catch (err) {}
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  } catch (err) {}
  return { title, cwd };
}

function listSessionsIn(dir) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch (err) {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!/\.jsonl$/i.test(name)) continue;
    const full = path.join(dir, name);
    let st;
    try {
      st = fs.statSync(full);
    } catch (err) {
      continue;
    }
    if (st.size < 500) continue;
    out.push({ id: name.replace(/\.jsonl$/i, ''), mtime: st.mtimeMs, file: full, size: st.size });
  }
  return out;
}

function listAllSessions() {
  const root = projectsRoot();
  let dirs = [];
  try {
    dirs = fs.readdirSync(root);
  } catch (err) {
    return { cwd: process.cwd(), sessions: [] };
  }
  const sessions = [];
  for (const d of dirs) {
    const dir = path.join(root, d);
    let st;
    try {
      st = fs.statSync(dir);
    } catch (err) {
      continue;
    }
    if (!st.isDirectory()) continue;
    const list = listSessionsIn(dir).sort((a, b) => b.mtime - a.mtime).slice(0, 60);
    for (const sess of list) {
      const meta = readSessionMeta(sess.file, sess.size);
      sessions.push({
        id: sess.id,
        key: d,
        cwd: meta.cwd || '',
        title: meta.title || '对话',
        mtime: sess.mtime
      });
    }
  }
  sessions.sort((a, b) => b.mtime - a.mtime);
  return { cwd: process.cwd(), sessions: sessions.slice(0, 300) };
}

function sessionResultText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => {
    if (b.type === 'text') return b.text || '';
    if (b.type === 'image') return '[图片]';
    return '';
  }).join('\n');
}

function readSessionEvents(key, id) {
  if (!/^[A-Za-z0-9-]+$/.test(String(key)) || !/^[0-9a-fA-F-]+$/.test(String(id))) return [];
  const full = path.join(projectsRoot(), String(key), String(id) + '.jsonl');
  let raw = '';
  try {
    raw = fs.readFileSync(full, 'utf8');
  } catch (err) {
    return [];
  }
  const events = [];
  const toolResults = new Map();
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch (err) {
      continue;
    }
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
            toolResults.set(b.tool_use_id, { text: sessionResultText(b.content), isError: !!b.is_error });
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
    if (r) {
      ev.result = r.text;
      ev.isError = r.isError;
    }
  }
  return events.slice(-400);
}

ipcMain.handle('session:history', (event, payload) => readSessionEvents(payload && payload.key, payload && payload.id));

ipcMain.handle('session:delete', async (event, payload) => {
  const key = String((payload && payload.key) || '');
  const id = String((payload && payload.id) || '');
  if (!/^[A-Za-z0-9-]+$/.test(key) || !/^[0-9a-fA-F-]+$/.test(id)) return { ok: false, error: '无效参数' };
  const full = path.join(projectsRoot(), key, id + '.jsonl');
  try {
    await shell.trashItem(full);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('dir:list', (event, target) => {
  let current = process.cwd();
  try {
    if (target && fs.statSync(target).isDirectory()) current = path.resolve(target);
  } catch (err) {}
  const drives = [];
  const hidden = hiddenDriveMask();
  for (let c = 65; c <= 90; c++) {
    const d = String.fromCharCode(c) + ':\\';
    try {
      if (fs.existsSync(d) && !(hidden & (1 << (c - 65)))) drives.push(d);
    } catch (err) {}
  }
  let parent = null;
  try {
    const p = path.dirname(current);
    if (p && p !== current) parent = p;
  } catch (err) {}
  let dirs = [];
  try {
    dirs = fs
      .readdirSync(current, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => ({ name: e.name, path: path.join(current, e.name) }));
  } catch (err) {}
  dirs.sort((a, b) => {
    const da = a.name.startsWith('.') ? 1 : 0;
    const db = b.name.startsWith('.') ? 1 : 0;
    return da - db || a.name.localeCompare(b.name);
  });
  let files = [];
  try {
    files = fs
      .readdirSync(current, { withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => {
        const full = path.join(current, e.name);
        let mtime = 0;
        try {
          mtime = fs.statSync(full).mtimeMs;
        } catch (err) {}
        return { name: e.name, path: full, mtime };
      });
  } catch (err) {}
  files.sort((a, b) => b.mtime - a.mtime || a.name.localeCompare(b.name));
  return { path: current, parent, dirs, drives, files };
});

ipcMain.handle('dir:create', (event, target, name) => {
  let parent = null;
  try {
    if (target && fs.statSync(target).isDirectory()) parent = path.resolve(target);
  } catch (err) {}
  if (!parent) return { ok: false, error: '目录不存在' };
  let base = String(name || '').trim() || '新建文件夹';
  if (/[\\/:*?"<>|]/.test(base)) return { ok: false, error: '名称不能包含 \\ / : * ? " < > |' };
  let candidate = path.join(parent, base);
  let index = 2;
  while (fs.existsSync(candidate)) candidate = path.join(parent, base + ' (' + index++ + ')');
  try {
    fs.mkdirSync(candidate);
    return { ok: true, path: candidate, name: path.basename(candidate) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('file:create', (event, target, name) => {
  let parent = null;
  try {
    if (target && fs.statSync(target).isDirectory()) parent = path.resolve(target);
  } catch (err) {}
  if (!parent) return { ok: false, error: '目录不存在' };
  let base = String(name || '').trim() || '新建文件.txt';
  if (/[\\/:*?"<>|]/.test(base)) return { ok: false, error: '名称不能包含 \\ / : * ? " < > |' };
  if (!path.extname(base)) base += '.txt';
  const candidate = path.join(parent, base);
  try {
    if (fs.existsSync(candidate)) return { ok: false, error: '同名文件已存在' };
    fs.writeFileSync(candidate, '');
    return { ok: true, path: candidate, name: path.basename(candidate) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

let driveMaskCache = { mask: 0, time: 0 };

function hiddenDriveMask() {
  if (Date.now() - driveMaskCache.time < 5000) return driveMaskCache.mask;
  let mask = 0;
  for (const hive of ['HKCU', 'HKLM']) {
    try {
      const out = execFileSync('reg.exe', ['query', hive + '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer', '/v', 'NoDrives'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      const m = out.match(/NoDrives\s+REG_DWORD\s+0x([0-9a-f]+)/i);
      if (m) mask |= parseInt(m[1], 16);
    } catch (err) {}
  }
  driveMaskCache = { mask, time: Date.now() };
  return mask;
}

function psQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

ipcMain.handle('dir:open-admin', (event, target) => {
  let dir = null;
  try {
    if (target && fs.statSync(target).isDirectory()) dir = path.resolve(target);
  } catch (err) {}
  if (!dir) return { ok: false, error: '目录不存在' };
  const claude = findClaude();
  const run = claude && claude.toLowerCase().endsWith('.exe') ? '& ' + psQuote(claude) : 'claude';
  const inner = 'Set-Location -LiteralPath ' + psQuote(dir) + '; ' + run;
  const command =
    "Start-Process -WindowStyle Normal -FilePath 'powershell.exe' -ArgumentList '-NoExit','-Command'," +
    psQuote(inner) +
    ' -Verb RunAs';
  try {
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', command], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    child.on('error', (err) => sendToRenderer('notice', '管理员身份打开失败: ' + err.message));
    child.on('exit', (code) => {
      if (code !== 0) sendToRenderer('notice', '管理员身份打开失败（可能已取消授权）' + (stderr.trim() ? ': ' + stderr.trim() : ''));
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('dir:open-claude-wt', (event, target, admin) => {
  let dir = null;
  try {
    if (target && fs.statSync(target).isDirectory()) dir = path.resolve(target);
  } catch (err) {}
  if (!dir) return { ok: false, error: '目录不存在' };
  const claude = findClaude();
  const run = claude && claude.toLowerCase().endsWith('.exe') ? '& ' + psQuote(claude) : 'claude';
  if (!admin) {
    try {
      const child = spawn('wt.exe', ['-d', dir, 'powershell.exe', '-NoExit', '-Command', run], { detached: true, stdio: 'ignore', windowsHide: true });
      child.on('error', (err) => sendToRenderer('notice', '打开 Windows Terminal 失败: ' + err.message));
      child.unref();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
  const list = ['-d', dir, 'powershell.exe', '-NoExit', '-Command', run].map(psQuote).join(',');
  const command = "Start-Process -FilePath 'wt.exe' -ArgumentList @(" + list + ') -Verb RunAs';
  try {
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', command], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    child.on('error', (err) => sendToRenderer('notice', '管理员身份打开失败: ' + err.message));
    child.on('exit', (code) => {
      if (code !== 0) sendToRenderer('notice', '管理员身份打开失败（可能已取消授权）' + (stderr.trim() ? ': ' + stderr.trim() : ''));
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

const FILE_IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon' };

ipcMain.handle('file:read', (event, target) => {
  try {
    const stat = fs.statSync(target);
    if (!stat.isFile()) return { ok: false, error: '不是文件' };
    const ext = path.extname(target).slice(1).toLowerCase();
    if (FILE_IMAGE_MIME[ext]) {
      return { ok: true, kind: 'image', mime: FILE_IMAGE_MIME[ext], data: fs.readFileSync(target).toString('base64') };
    }
    if (stat.size > 5 * 1024 * 1024) return { ok: false, error: '文件过大（超过 5MB）' };
    return { ok: true, kind: 'text', data: fs.readFileSync(target, 'utf8') };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('file:write', (event, target, data) => {
  try {
    fs.writeFileSync(target, String(data || ''), 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('file:rename', (event, target, name) => {
  const clean = String(name || '').trim();
  if (!clean || /[\\/:*?"<>|]/.test(clean) || clean === '.' || clean === '..') return { ok: false, error: '名称无效' };
  try {
    const dest = path.join(path.dirname(target), clean);
    if (dest === target) return { ok: true, path: target };
    if (fs.existsSync(dest)) return { ok: false, error: '同名文件已存在' };
    fs.renameSync(target, dest);
    return { ok: true, path: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('file:delete', async (event, target) => {
  try {
    await shell.trashItem(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('dialog:pick-dir', async () => {
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  const res = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
  return res.canceled || !res.filePaths.length ? '' : res.filePaths[0];
});

function ideaExe() {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const p = path.join(dir, 'idea64.exe');
    try {
      if (fs.existsSync(p)) return p;
    } catch (err) {}
  }
  const local = process.env.LOCALAPPDATA || '';
  const roots = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'JetBrains'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'JetBrains'),
    path.join(local, 'Programs'),
    path.join(local, 'JetBrains', 'Toolbox', 'apps')
  ];
  const found = [];
  const walk = (dir, depth) => {
    if (depth < 0 || !dir) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      return;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth - 1);
      else if (/^idea64\.exe$/i.test(e.name)) found.push(p);
    }
  };
  for (const root of roots) walk(root, 5);
  found.sort().reverse();
  return found[0] || null;
}

function typoraExe() {
  const candidates = [];
  const desktopDirs = [];
  try {
    desktopDirs.push(app.getPath('desktop'));
  } catch (err) {}
  desktopDirs.push(path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop'));
  for (const dir of desktopDirs) {
    try {
      const target = shell.readShortcutLink(path.join(dir, 'Typora.lnk')).target;
      if (target) candidates.push(target);
    } catch (err) {}
  }
  candidates.push(
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Typora', 'Typora.exe'),
    path.join(process.env.ProgramFiles || '', 'Typora', 'Typora.exe'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'Typora', 'Typora.exe')
  );
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch (err) {}
  }
  return null;
}

ipcMain.handle('file:save-png', (event, target, dataUrl) => {
  try {
    const dir = path.dirname(target);
    const base = path.basename(target, path.extname(target));
    let dest = path.join(dir, base + '_批注.png');
    let n = 1;
    while (fs.existsSync(dest)) dest = path.join(dir, base + '_批注' + n++ + '.png');
    fs.writeFileSync(dest, Buffer.from(String(dataUrl).split(',')[1] || '', 'base64'));
    return { ok: true, path: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('path:probe', async (event, target) => {
  try {
    const p = String(target || '').trim();
    if (!p) return { ok: false, exists: false };
    const st = fs.statSync(p);
    const isImage = !st.isDirectory() && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(p);
    return { ok: true, exists: true, isDir: st.isDirectory(), isImage };
  } catch (err) {
    return { ok: false, exists: false };
  }
});

ipcMain.handle('file:open-with', async (event, target, app) => {
  try {
    if (app === 'explorer') {
      let isDir = false;
      try {
        isDir = fs.statSync(target).isDirectory();
      } catch (err) {}
      if (isDir) {
        const err = await shell.openPath(target);
        if (err) return { ok: false, error: err };
      } else {
        shell.showItemInFolder(target);
      }
      return { ok: true };
    }
    if (app === 'default') {
      const err = await shell.openPath(target);
      if (err) return { ok: false, error: err };
      return { ok: true };
    }
    if (app === 'notepad') {
      const child = spawn('notepad.exe', [target], { detached: true, stdio: 'ignore' });
      child.on('error', (err) => sendToRenderer('notice', '打开记事本失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    if (app === 'typora') {
      const exe = typoraExe();
      if (!exe) return { ok: false, error: '未找到 Typora' };
      const child = spawn(exe, [target], { detached: true, stdio: 'ignore' });
      child.on('error', (err) => sendToRenderer('notice', '打开 Typora 失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    if (app === 'vscode') {
      const isDir = fs.statSync(target).isDirectory();
      const exe = vsCodeExe();
      const arg = isDir ? '.' : '"' + target + '"';
      const opts = { cwd: isDir ? target : path.dirname(target), detached: true, stdio: 'ignore', windowsHide: true };
      const child = exe ? spawn(exe, [target], opts) : spawn('cmd.exe', ['/d', '/s', '/c', 'code ' + arg], opts);
      child.on('error', (err) => sendToRenderer('notice', '打开 VS Code 失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    if (app === 'idea') {
      const exe = ideaExe();
      if (!exe) return { ok: false, error: '未找到 IntelliJ IDEA' };
      const child = spawn(exe, [target], { detached: true, stdio: 'ignore', windowsHide: true });
      child.on('error', (err) => sendToRenderer('notice', '打开 IDEA 失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    return { ok: false, error: '未知打开方式' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('attach:save-buffer', (event, payload) => {
  const dir = attachmentDir();
  const ext = path.extname(payload.name || '') || '.png';
  const dest = path.join(dir, 'img-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + ext);
  fs.writeFileSync(dest, Buffer.from(payload.data));
  return dest;
});

ipcMain.handle('attach:copy-file', (event, srcPath) => {
  const dir = attachmentDir();
  const base = path.basename(srcPath);
  let dest = path.join(dir, base);
  if (fs.existsSync(dest)) dest = path.join(dir, Date.now() + '-' + base);
  fs.copyFileSync(srcPath, dest);
  return dest;
});

ipcMain.handle('quick:load', () => {
  try {
    const data = JSON.parse(fs.readFileSync(QUICK_FILE, 'utf8'));
    if (Array.isArray(data)) return data;
  } catch (err) {}
  return [
    { label: '清空上下文', command: '/clear' },
    { label: '压缩上下文', command: '/compact' },
    { label: '切换模型', command: '/model' },
    { label: '初始化项目', command: '/init' },
    { label: '查看帮助', command: '/help' }
  ];
});

ipcMain.handle('quick:save', (event, list) => {
  const clean = (Array.isArray(list) ? list : [])
    .filter((item) => item && String(item.command || '').trim())
    .map((item) => {
      const command = String(item.command).trim();
      return { label: String(item.label || '').trim() || command, command, folder: item.folder === true };
    });
  fs.writeFileSync(QUICK_FILE, JSON.stringify(clean, null, 2));
  return clean;
});

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (err) {
    return null;
  }
}

function modelDisplayName(data) {
  const env = (data && data.env) || {};
  const text = [
    env.ANTHROPIC_BASE_URL,
    env.ANTHROPIC_DEFAULT_SONNET_MODEL,
    env.ANTHROPIC_DEFAULT_OPUS_MODEL,
    env.ANTHROPIC_DEFAULT_HAIKU_MODEL
  ].join(' ');
  if (/deepseek/i.test(text)) return 'DeepSeek';
  if (/bigmodel|zhipu|glm/i.test(text)) return 'GLM';
  if (/moonshot|kimi/i.test(text)) return 'Kimi';
  if (/dashscope|qwen|tongyi/i.test(text)) return 'Qwen';
  if (/openai|gpt/i.test(text)) return 'OpenAI';
  const model = env.ANTHROPIC_DEFAULT_OPUS_MODEL || env.ANTHROPIC_DEFAULT_SONNET_MODEL || '';
  return String(model).replace(/\[[^\]]*\]/g, '');
}

function modelDetail(data) {
  const env = (data && data.env) || {};
  return (
    env.ANTHROPIC_DEFAULT_OPUS_MODEL ||
    env.ANTHROPIC_DEFAULT_SONNET_MODEL ||
    env.ANTHROPIC_DEFAULT_HAIKU_MODEL ||
    ''
  );
}

function listModels() {
  const models = [];
  const aliases = readSettings().modelNames || {};
  let names = [];
  try {
    names = fs.readdirSync(CLAUDE_DIR);
  } catch (err) {
    return { active: 'settings.json', models };
  }
  for (const name of names) {
    if (!/^settings(\.json.*|\..+\.json)$/i.test(name)) continue;
    const data = readJsonFile(path.join(CLAUDE_DIR, name));
    if (!data) continue;
    let label = modelDisplayName(data);
    if (!label) {
      const m = name.match(/^settings\.(.+)\.json/i) || name.match(/^settings\.json(.+)$/i);
      label = (m && m[1]) || name;
    }
    models.push({
      file: name,
      name: aliases[name] || label,
      defaultName: label,
      detail: modelDetail(data),
      active: name === 'settings.json'
    });
  }
  models.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || a.name.localeCompare(b.name, 'zh-CN'));
  return { active: 'settings.json', models };
}

ipcMain.handle('models:list', () => listModels());

ipcMain.handle('models:apply', (event, file) => {
  if (typeof file !== 'string' || !file) return { ok: false, error: '无效的文件' };
  const nameOnly = path.basename(file);
  const target = path.join(CLAUDE_DIR, nameOnly);
  if (!fs.existsSync(target)) return { ok: false, error: '文件不存在' };
  if (nameOnly === 'settings.json') return { ok: true, list: listModels() };
  const active = path.join(CLAUDE_DIR, 'settings.json');
  const aliases = Object.assign({}, readSettings().modelNames || {});
  let backup = null;
  try {
    if (fs.existsSync(active)) {
      const data = readJsonFile(active) || {};
      let label = String(aliases['settings.json'] || modelDisplayName(data) || 'model').replace(/[\\/:*?"<>|\s]/g, '') || 'model';
      backup = path.join(CLAUDE_DIR, 'settings.json' + label);
      let n = 2;
      while (fs.existsSync(backup)) {
        backup = path.join(CLAUDE_DIR, 'settings.json' + label + n++);
      }
      fs.renameSync(active, backup);
    }
    try {
      fs.renameSync(target, active);
    } catch (err) {
      if (backup && fs.existsSync(backup)) fs.renameSync(backup, active);
      throw err;
    }
    const next = {};
    for (const key of Object.keys(aliases)) {
      if (key === nameOnly) next['settings.json'] = aliases[key];
      else if (key === 'settings.json') {
        if (backup) next[path.basename(backup)] = aliases[key];
      } else {
        next[key] = aliases[key];
      }
    }
    writeSettings({ modelNames: next });
    return { ok: true, list: listModels() };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('models:create', (event, name) => {
  const label = String(name || '').trim();
  if (!label) return { ok: false, error: '请输入显示名称' };
  const base = label.replace(/[\\/:*?"<>|\s]+/g, '');
  if (!base) return { ok: false, error: '名称无效' };
  let file = 'settings.json' + base;
  let n = 2;
  while (fs.existsSync(path.join(CLAUDE_DIR, file))) file = 'settings.json' + base + n++;
  const skeleton = {
    env: {
      ANTHROPIC_BASE_URL: '',
      ANTHROPIC_AUTH_TOKEN: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: '',
      ANTHROPIC_DEFAULT_SONNET_MODEL: '',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: ''
    }
  };
  try {
    fs.writeFileSync(path.join(CLAUDE_DIR, file), JSON.stringify(skeleton, null, 2));
    const names = Object.assign({}, readSettings().modelNames || {});
    names[file] = label;
    writeSettings({ modelNames: names });
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true, file, name: label };
});

function vsCodeExe() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Microsoft VS Code', 'Code.exe'),
    path.join(process.env.ProgramFiles || '', 'Microsoft VS Code', 'Code.exe'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft VS Code', 'Code.exe')
  ];
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch (err) {}
  }
  return null;
}

ipcMain.handle('models:pick-icon', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: '选择模型图标',
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'ico', 'bmp'] }],
    properties: ['openFile']
  });
  if (!res || res.canceled || !res.filePaths.length) return { ok: false, error: '已取消' };
  const src = res.filePaths[0];
  const dir = path.join(app.getPath('userData'), 'model-icons');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, 'icon-' + Date.now().toString(36) + (path.extname(src) || '.png'));
  try {
    fs.copyFileSync(src, dest);
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true, path: dest };
});

ipcMain.handle('models:edit', (event, file) => {
  const nameOnly = path.basename(String(file || ''));
  const target = path.join(CLAUDE_DIR, nameOnly);
  if (!nameOnly || !fs.existsSync(target)) return { ok: false, error: '文件不存在' };
  const fail = (msg) => sendToRenderer('notice', '打开 VS Code 失败: ' + msg);
  try {
    const exe = vsCodeExe();
    const child = exe
      ? spawn(exe, [target], { detached: true, stdio: 'ignore', windowsHide: true })
      : spawn('code', [target], { shell: true, detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', (err) => fail(err.message));
    if (!exe) child.on('exit', (code) => { if (code !== 0) fail('未找到 VS Code，请确认已安装并加入 PATH'); });
    child.unref();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

const POEM_XLSX = path.join(__dirname, '毛主席诗词汇总.xlsx');

function decodeXmlEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&');
}

async function loadPoemsFromXlsx() {
  const extractZip = require('extract-zip');
  const tmp = path.join(os.tmpdir(), 'my-claude-poems-' + Date.now());
  try {
    await extractZip(POEM_XLSX, { dir: tmp });
    const ssPath = path.join(tmp, 'xl', 'sharedStrings.xml');
    let strings = [];
    if (fs.existsSync(ssPath)) {
      const xml = fs.readFileSync(ssPath, 'utf8');
      strings = Array.from(xml.matchAll(/<si>([\s\S]*?)<\/si>/g)).map((m) =>
        decodeXmlEntities(Array.from(m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((t) => t[1]).join(''))
      );
    }
    const sheetDir = path.join(tmp, 'xl', 'worksheets');
    const sheetFile = fs.readdirSync(sheetDir).filter((f) => f.endsWith('.xml'))[0];
    if (!sheetFile) return null;
    const xml = fs.readFileSync(path.join(sheetDir, sheetFile), 'utf8');
    const colLetters = (ref) => (ref.match(/^[A-Z]+/) || [''])[0];
    const rows = Array.from(xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)).map((m) => {
      const cells = {};
      for (const cm of m[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
        const col = colLetters(cm[1]);
        const attrs = cm[2];
        const body = cm[3];
        let v = '';
        const vm = body.match(/<v>([\s\S]*?)<\/v>/);
        if (vm) v = decodeXmlEntities(vm[1]);
        const isM = body.match(/<t[^>]*>([\s\S]*?)<\/t>/);
        if (/t="inlineStr"/.test(attrs) && isM) v = decodeXmlEntities(isM[1]);
        if (/t="s"/.test(attrs)) {
          const idx = parseInt(v, 10);
          v = Number.isFinite(idx) && strings[idx] !== undefined ? strings[idx] : '';
        }
        cells[col] = String(v).trim();
      }
      return cells;
    });
    const poems = rows.slice(1).filter((r) => r.A).map((r) => ({
      title: r.A,
      time: r.B || '',
      bg: r.C || '',
      context: r.D || '',
      quotes: String(r.E || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    })).filter((p) => p.quotes.length && p.time);
    return poems;
  } catch (err) {
    return null;
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (err) {}
  }
}

ipcMain.handle('poems:load', async () => {
  if (!fs.existsSync(POEM_XLSX)) return null;
  return await loadPoemsFromXlsx();
});

const POEM_FONT_FILES = [
  { file: 'STXINGKA.TTF', name: '华文行楷' },
  { file: 'STXINWEI.TTF', name: '华文新魏' },
  { file: 'STLITI.TTF', name: '华文隶书' },
  { file: 'STHUPO.TTF', name: '华文琥珀' },
  { file: 'STKAITI.TTF', name: '华文楷体' },
  { file: 'STFANGSO.TTF', name: '华文仿宋' },
  { file: 'SIMLI.TTF', name: '隶书' },
  { file: 'SIMKAI.TTF', name: '楷体' },
  { file: 'SIMFANG.TTF', name: '仿宋' }
];

ipcMain.handle('poems:fonts', () => {
  const dirs = [path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'), path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts')];
  return POEM_FONT_FILES.filter((f) => dirs.some((d) => fs.existsSync(path.join(d, f.file)))).map((f) => f.name);
});

ipcMain.handle('models:defaults', () => {
  const data = readJsonFile(path.join(CLAUDE_DIR, 'settings.json')) || {};
  const env = data.env || {};
  return {
    options: [env.ANTHROPIC_DEFAULT_HAIKU_MODEL, env.ANTHROPIC_DEFAULT_SONNET_MODEL, env.ANTHROPIC_DEFAULT_OPUS_MODEL]
      .filter((v) => typeof v === 'string' && v),
    subagentModel: typeof env.CLAUDE_CODE_SUBAGENT_MODEL === 'string' ? env.CLAUDE_CODE_SUBAGENT_MODEL : '',
    effort: typeof env.CLAUDE_CODE_EFFORT_LEVEL === 'string' ? env.CLAUDE_CODE_EFFORT_LEVEL : ''
  };
});

ipcMain.handle('models:set-defaults', (event, patch) => {
  const target = path.join(CLAUDE_DIR, 'settings.json');
  const data = readJsonFile(target);
  if (!data) return { ok: false, error: 'settings.json 不存在或格式错误' };
  const env = Object.assign({}, data.env || {});
  if (patch && typeof patch.subagentModel === 'string') {
    if (patch.subagentModel) env.CLAUDE_CODE_SUBAGENT_MODEL = patch.subagentModel;
    else delete env.CLAUDE_CODE_SUBAGENT_MODEL;
  }
  if (patch && typeof patch.effort === 'string') {
    if (patch.effort) env.CLAUDE_CODE_EFFORT_LEVEL = patch.effort;
    else delete env.CLAUDE_CODE_EFFORT_LEVEL;
  }
  data.env = env;
  try {
    fs.writeFileSync(target, JSON.stringify(data, null, 2));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

function frontmatterField(block, key) {
  const lines = block.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(new RegExp('^' + key + ':\\s*(.*)$'));
    if (!m) continue;
    const value = m[1].trim();
    const indent = lines[i].match(/^\s*/)[0].length;
    if (!/^[>|][+-]?$/.test(value)) return value.replace(/^["']|["']$/g, '');
    const parts = [];
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j];
      if (!line.trim()) continue;
      if (line.match(/^\s*/)[0].length <= indent) break;
      parts.push(line.trim());
    }
    return parts.join(value[0] === '|' ? '\n' : ' ').trim();
  }
  return '';
}

function markdownSection(text, title) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let start = -1;
  let level = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m && m[2].trim() === title) {
      start = i + 1;
      level = m[1].length;
      break;
    }
  }
  if (start < 0) return '';
  const out = [];
  for (let i = start; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+/);
    if (m && m[1].length <= level) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

ipcMain.handle('skills:list', () => {
  const skills = [];
  let entries = [];
  try {
    entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true });
  } catch (err) {
    return skills;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
    const full = path.join(SKILLS_DIR, entry.name);
    let stat = null;
    try {
      stat = fs.statSync(full);
    } catch (err) {
      continue;
    }
    let file = null;
    if (stat.isDirectory()) {
      const candidate = path.join(full, 'SKILL.md');
      try {
        if (fs.existsSync(candidate)) file = candidate;
      } catch (err) {}
    } else if (stat.isFile() && /\.md$/i.test(entry.name)) {
      file = full;
    }
    if (!file) continue;
    let name = entry.name.replace(/\.md$/i, '');
    let description = '';
    let summary = '';
    let detail = '';
    try {
      const text = fs.readFileSync(file, 'utf8');
      const fm = text.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/);
      if (fm) {
        const n = frontmatterField(fm[1], 'name');
        const d = frontmatterField(fm[1], 'description');
        if (n) name = n;
        if (d) description = d;
      }
      summary = markdownSection(text, '功能简介');
      detail = markdownSection(text, '功能详情');
    } catch (err) {}
    skills.push({ name, description, summary, detail });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  return skills;
});

const chatProcs = new Map();

function chatSendTo(id, payload) {
  sendToRenderer('chat:event', Object.assign({ id }, payload));
}

function chatKillProc(entry) {
  clearTimeout(entry.idleTimer);
  entry.idleTimer = null;
  clearTimeout(entry.interruptTimer);
  entry.interruptTimer = null;
  entry.interruptPending = false;
  const proc = entry.proc;
  entry.proc = null;
  if (proc) {
    proc.intentional = true;
    try {
      proc.stdin.end();
    } catch (err) {}
    try {
      proc.kill();
    } catch (err) {}
  }
}

function chatSpawn(entry, resumeId) {
  chatKillProc(entry);
  entry.buf = '';
  const cli = findClaude();
  if (!cli) return { ok: false, error: '未找到 claude 可执行文件' };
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
  } else {
    entry.sessionId = crypto.randomUUID();
    args.push('--session-id', entry.sessionId);
  }
  const proc = spawn(cli, args, { cwd: entry.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  entry.proc = proc;
  proc.stdout.on('data', (d) => {
    entry.buf += d.toString('utf8');
    let i;
    while ((i = entry.buf.indexOf('\n')) >= 0) {
      const line = entry.buf.slice(0, i).trim();
      entry.buf = entry.buf.slice(i + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch (err) {
        continue;
      }
      if (msg.type === 'system' && msg.subtype === 'init' && msg.session_id) {
        entry.sessionId = msg.session_id;
      }
      if (msg.type === 'result') {
        if (entry.interruptPending) {
          entry.interruptPending = false;
          clearTimeout(entry.interruptTimer);
          entry.interruptTimer = null;
        }
        clearTimeout(entry.idleTimer);
        entry.idleTimer = setTimeout(() => {
          entry.idleTimer = null;
          if (entry.proc) chatKillProc(entry);
        }, 120000);
      }
      chatSendTo(entry.id, { kind: 'msg', data: msg });
    }
  });
  proc.stderr.on('data', (d) => chatSendTo(entry.id, { kind: 'stderr', text: d.toString('utf8') }));
  proc.on('error', (err) => {
    entry.proc = null;
    chatSendTo(entry.id, { kind: 'error', message: err.message });
  });
  proc.on('exit', (code) => {
    if (entry.proc === proc) entry.proc = null;
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
    chatSendTo(entry.id, { kind: 'exit', code, silent: !!proc.intentional });
  });
  return null;
}

ipcMain.handle('chat:send', (event, payload) => {
  const id = Number(payload && payload.id);
  const text = String((payload && payload.text) || '').trim();
  if (!id || !text) return { ok: false, error: '空消息' };
  let entry = chatProcs.get(id);
  if (!entry) {
    entry = {
      id,
      cwd: (payload && payload.cwd) || process.cwd(),
      sessionId: (payload && payload.sessionId) || null,
      proc: null,
      buf: '',
      idleTimer: null,
      interruptTimer: null,
      interruptPending: false
    };
    chatProcs.set(id, entry);
  }
  if (!entry.proc) {
    const err = chatSpawn(entry, entry.sessionId);
    if (err) return err;
  }
  const line = JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } });
  try {
    entry.proc.stdin.write(line + '\n');
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true, sessionId: entry.sessionId };
});

ipcMain.handle('chat:interrupt', (event, id) => {
  const entry = chatProcs.get(Number(id));
  if (!entry || !entry.proc) return { ok: false };
  entry.interruptPending = true;
  try {
    entry.proc.stdin.write(JSON.stringify({
      type: 'control_request',
      request_id: 'int_' + Date.now(),
      request: { subtype: 'interrupt' }
    }) + '\n');
  } catch (err) {}
  clearTimeout(entry.interruptTimer);
  entry.interruptTimer = setTimeout(() => {
    entry.interruptTimer = null;
    entry.interruptPending = false;
    chatKillProc(entry);
    chatSendTo(entry.id, { kind: 'interrupted', killed: true });
  }, 3000);
  return { ok: true };
});

ipcMain.on('chat:close', (event, id) => {
  const entry = chatProcs.get(Number(id));
  if (!entry) return;
  chatKillProc(entry);
  chatProcs.delete(Number(id));
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  for (const entry of chatProcs.values()) chatKillProc(entry);
  chatProcs.clear();
  app.quit();
});
