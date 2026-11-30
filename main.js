const { app, BrowserWindow, ipcMain, screen, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const crypto = require('crypto');
const { CLAUDE_DIR, SKILLS_DIR } = require('./src/main/paths');
const { migrateUserData, readSettings, writeSettings } = require('./src/main/services/settings');
const quickService = require('./src/main/services/quick');
const sessions = require('./src/main/services/sessions');
const files = require('./src/main/services/files');
const launcher = require('./src/main/services/launcher');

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
