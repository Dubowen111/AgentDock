const fs = require('fs');
const { spawn } = require('child_process');
const { state } = require('../state');
const { FULLSCREEN_SCRIPT } = require('../paths');

function stopFullscreenWatcher() {
  if (state.fullscreenProc) {
    const proc = state.fullscreenProc;
    state.fullscreenProc = null;
    try {
      proc.kill();
    } catch (err) {}
  }
  state.otherFullscreen = false;
  state.hiddenForFullscreen = false;
}

function applyFullscreenState() {
  const mainWindow = state.mainWindow;
  if (!mainWindow || mainWindow.isDestroyed() || !state.compactSide) return;
  if (state.otherFullscreen) {
    if (!state.hiddenForFullscreen && mainWindow.isVisible() && !mainWindow.isMinimized()) {
      state.hiddenForFullscreen = true;
      mainWindow.hide();
    }
    return;
  }
  if (state.hiddenForFullscreen) {
    state.hiddenForFullscreen = false;
    if (!mainWindow.isMinimized()) {
      mainWindow.showInactive();
      mainWindow.setAlwaysOnTop(true);
    }
  }
}

function startFullscreenWatcher() {
  stopFullscreenWatcher();
  const mainWindow = state.mainWindow;
  if (process.platform !== 'win32' || !mainWindow || mainWindow.isDestroyed()) return;
  const script = FULLSCREEN_SCRIPT;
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
  state.fullscreenProc = proc;
  let buffer = '';
  proc.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line !== 'FS 0' && line !== 'FS 1') continue;
      state.otherFullscreen = line === 'FS 1';
      applyFullscreenState();
    }
  });
  proc.stderr.on('data', () => {});
  proc.on('error', () => {
    if (state.fullscreenProc === proc) state.fullscreenProc = null;
  });
  proc.on('exit', () => {
    if (state.fullscreenProc !== proc) return;
    state.fullscreenProc = null;
    if (state.hiddenForFullscreen) {
      state.hiddenForFullscreen = false;
      const win = state.mainWindow;
      if (win && !win.isDestroyed()) {
        win.showInactive();
        if (state.compactSide) win.setAlwaysOnTop(true);
      }
    }
  });
}

module.exports = { stopFullscreenWatcher, applyFullscreenState, startFullscreenWatcher };
