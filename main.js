const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const crypto = require('crypto');
const { migrateUserData, readSettings, writeSettings } = require('./src/main/services/settings');
const quickService = require('./src/main/services/quick');
const sessions = require('./src/main/services/sessions');
const files = require('./src/main/services/files');
const launcher = require('./src/main/services/launcher');
const models = require('./src/main/services/models');
const poems = require('./src/main/services/poems');
const skills = require('./src/main/services/skills');

migrateUserData();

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

ipcMain.handle('settings:save', (event, patch) => writeSettings(patch));

ipcMain.handle('history:list', () => sessions.listAllSessions());

ipcMain.handle('session:history', (event, payload) => readSessionEvents(payload && payload.key, payload && payload.id));

ipcMain.handle('session:delete', (event, payload) => sessions.deleteSession(payload));

ipcMain.handle('dir:list', (event, target) => files.listDir(target));

ipcMain.handle('dir:create', (event, target, name) => files.createDir(target, name));

ipcMain.handle('file:create', (event, target, name) => files.createFile(target, name));

ipcMain.handle('dir:open-admin', (event, target) => launcher.openAdmin(target, sendToRenderer));

ipcMain.handle('dir:open-claude-wt', (event, target, admin) => launcher.openClaudeWt(target, admin, sendToRenderer));

ipcMain.handle('file:read', (event, target) => files.readFile(target));

ipcMain.handle('file:write', (event, target, data) => files.writeFile(target, data));

ipcMain.handle('file:rename', (event, target, name) => files.renameFile(target, name));

ipcMain.handle('file:delete', (event, target) => files.deleteFile(target));

ipcMain.handle('dialog:pick-dir', () => files.pickDirectory());

ipcMain.handle('file:save-png', (event, target, dataUrl) => files.savePng(target, dataUrl));

ipcMain.handle('path:probe', (event, target) => files.probePath(target));

ipcMain.handle('file:open-with', (event, target, app) => launcher.openWith(target, app, sendToRenderer));

ipcMain.handle('attach:save-buffer', (event, payload) => files.saveAttachment(payload));

ipcMain.handle('attach:copy-file', (event, srcPath) => files.copyAttachment(srcPath));

ipcMain.handle('quick:load', () => quickService.load());

ipcMain.handle('quick:save', (event, list) => quickService.save(list));

ipcMain.handle('models:list', () => models.listModels());

ipcMain.handle('models:apply', (event, file) => models.applyModel(file));

ipcMain.handle('models:create', (event, name) => models.createModel(name));

ipcMain.handle('models:pick-icon', () => models.pickIcon(mainWindow));

ipcMain.handle('models:edit', (event, file) => models.editModel(file, sendToRenderer));

ipcMain.handle('poems:load', () => poems.load());

ipcMain.handle('poems:fonts', () => poems.fonts());

ipcMain.handle('models:defaults', () => models.defaults());

ipcMain.handle('models:set-defaults', (event, patch) => models.setDefaults(patch));

ipcMain.handle('skills:list', () => skills.list());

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
  const cli = launcher.findClaude();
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
