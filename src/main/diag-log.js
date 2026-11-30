const fs = require('fs');
const path = require('path');
const { app, ipcMain, screen, shell } = require('electron');

const KEEP_DAYS = 7;
const MAX_BYTES = 50 * 1024 * 1024;
const IS_TEST = process.argv.some((arg) => arg.startsWith('--remote-debugging-port'));

let dir = '';
let currentDay = '';
let currentFile = '';
let bytes = 0;
let degraded = false;
let queue = [];
let writing = false;
let moveAt = 0;
let resizeAt = 0;

function pad(value, width = 2) {
  return String(value).padStart(width, '0');
}

function stamp() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '.' + pad(d.getMilliseconds(), 3);
}

function dayStamp() {
  const d = new Date();
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
}

function logDir() {
  return path.join(app.getPath('userData'), 'logs', IS_TEST ? 'test' : '');
}

function ensureDir() {
  fs.mkdirSync(dir, { recursive: true });
}

function dayFile(day) {
  return path.join(dir, 'usage-' + day + '.jsonl');
}

function openDay() {
  const day = dayStamp();
  if (day === currentDay && currentFile) return;
  currentDay = day;
  currentFile = dayFile(day);
  try {
    bytes = fs.statSync(currentFile).size;
  } catch (err) {
    bytes = 0;
  }
  degraded = bytes > MAX_BYTES;
}

function cleanup() {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch (err) {
    return;
  }
  const now = Date.now();
  for (const name of names) {
    if (!/^usage-\d{8}\.jsonl$/.test(name)) continue;
    const file = path.join(dir, name);
    try {
      if (now - fs.statSync(file).mtimeMs > KEEP_DAYS * 86400000) fs.unlinkSync(file);
    } catch (err) {}
  }
}

function pump() {
  if (writing || !queue.length) return;
  const job = queue.shift();
  writing = true;
  fs.appendFile(job.file, job.chunk, (err) => {
    writing = false;
    if (!err && job.file === currentFile) {
      bytes += Buffer.byteLength(job.chunk);
      if (!degraded && bytes > MAX_BYTES) {
        degraded = true;
        appendEntries([{ t: stamp(), s: 'main', c: 'log', n: 'degraded', d: { bytes } }]);
      }
    }
    pump();
  });
}

function enqueue(chunk) {
  queue.push({ file: currentFile, chunk });
  if (queue.length > 500) queue.splice(0, queue.length - 500);
  pump();
}

function appendEntries(entries) {
  if (!dir || !Array.isArray(entries) || !entries.length) return;
  openDay();
  const lines = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    if (degraded && entry.c === 'motion') continue;
    let line = '';
    try {
      line = JSON.stringify(entry);
    } catch (err) {
      line = '';
    }
    if (line) lines.push(line);
  }
  if (!lines.length) return;
  enqueue(lines.join('\n') + '\n');
}

function bounds(win) {
  try {
    const b = win.getBounds();
    const display = screen.getDisplayMatching(b);
    return { b, wa: display.workArea, full: display.bounds };
  } catch (err) {
    return null;
  }
}

function recordWindow(name, win) {
  appendEntries([{ t: stamp(), s: 'main', c: 'window', n: name, d: bounds(win) }]);
}

function attach(win) {
  win.on('move', () => {
    const now = Date.now();
    if (now - moveAt < 30) return;
    moveAt = now;
    recordWindow('move', win);
  });
  win.on('resize', () => {
    const now = Date.now();
    if (now - resizeAt < 30) return;
    resizeAt = now;
    recordWindow('resize', win);
  });
  for (const name of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore', 'minimize', 'show', 'hide', 'focus', 'blur']) {
    win.on(name, () => recordWindow(name, win));
  }
}

function info() {
  openDay();
  return { dir, file: currentFile, bytes, degraded, test: IS_TEST };
}

function clear() {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch (err) {
    names = [];
  }
  for (const name of names) {
    if (!/^usage-\d{8}\.jsonl$/.test(name)) continue;
    try {
      fs.unlinkSync(path.join(dir, name));
    } catch (err) {}
  }
  queue = [];
  currentDay = '';
  currentFile = '';
  bytes = 0;
  degraded = false;
  openDay();
  return info();
}

function init() {
  try {
    dir = logDir();
  } catch (err) {
    dir = '';
  }
  if (!dir) return;
  try {
    ensureDir();
    openDay();
    cleanup();
  } catch (err) {}
  ipcMain.on('log:append', (event, batch) => appendEntries(batch));
  ipcMain.handle('log:info', () => info());
  ipcMain.handle('log:clear', () => clear());
  ipcMain.handle('log:open', () => {
    try {
      ensureDir();
      shell.openPath(dir);
    } catch (err) {}
    return { ok: true };
  });
  app.on('browser-window-created', (event, win) => attach(win));
  app.whenReady().then(() => {
    appendEntries([{
      t: stamp(),
      s: 'main',
      c: 'app',
      n: 'ready',
      d: {
        test: IS_TEST,
        version: app.getVersion(),
        displays: screen.getAllDisplays().map((d) => ({ b: d.bounds, wa: d.workArea, scale: d.scaleFactor }))
      }
    }]);
  });
}

module.exports = { init };
