const fs = require('fs');
const { spawn } = require('child_process');
const { screen } = require('electron');
const { state } = require('../state');
const { APPBAR_SCRIPT } = require('../paths');

function stopAppbar() {
  const proc = state.appbarProc;
  state.appbarProc = null;
  state.appbarWidth = 0;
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
  const mainWindow = state.mainWindow;
  if (!mainWindow || mainWindow.isDestroyed() || !state.compactSide || process.platform !== 'win32') {
    stopAppbar();
    return;
  }
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const width = Math.max(1, Math.round((state.peeking && state.peekBounds ? state.peekBounds.width : bounds.width) * display.scaleFactor));
  if (state.appbarProc) {
    if (state.appbarWidth !== width) {
      try {
        state.appbarProc.stdin.write('SET ' + width + '\n');
      } catch (err) {}
      state.appbarWidth = width;
    }
    return;
  }
  const script = APPBAR_SCRIPT;
  if (!fs.existsSync(script)) return;
  let hwnd = '0';
  try {
    const buf = mainWindow.getNativeWindowHandle();
    hwnd = buf.length === 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
  } catch (err) {}
  let proc;
  try {
    proc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, String(width), state.compactSide === 'right' ? '2' : '0', hwnd, String(process.pid)], { windowsHide: true });
  } catch (err) {
    return;
  }
  state.appbarProc = proc;
  state.appbarWidth = width;
  proc.stdout.on('data', () => {});
  proc.stderr.on('data', () => {});
  proc.on('error', () => {
    if (state.appbarProc === proc) {
      state.appbarProc = null;
      state.appbarWidth = 0;
    }
  });
  proc.on('exit', () => {
    if (state.appbarProc === proc) {
      state.appbarProc = null;
      state.appbarWidth = 0;
    }
  });
}

function appbarHold(hold) {
  if (!state.appbarProc) return;
  try {
    state.appbarProc.stdin.write(hold ? 'SUSPEND\n' : 'RESUME\n');
  } catch (err) {}
}

module.exports = { stopAppbar, syncAppbar, appbarHold };
