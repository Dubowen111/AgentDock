const fs = require('fs');
const { screen } = require('electron');
const { state } = require('../state');
const { readSettings, settingsFile } = require('../services/settings');
const { syncAppbar, stopAppbar } = require('./appbar');
const { closePeekWindow } = require('./peek');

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
  clearTimeout(state.saveWidthTimer);
  state.saveWidthTimer = setTimeout(() => {
    try {
      const data = Object.assign(readSettings(), { compactWidth: width });
      fs.writeFileSync(settingsFile(), JSON.stringify(data, null, 2));
    } catch (err) {}
  }, 300);
}

function setCompact(side) {
  const mainWindow = state.mainWindow;
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  closePeekWindow();
  state.peekBounds = null;
  state.peekWidth = 0;
  state.peeking = false;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  if (side === 'left' || side === 'right') {
    if (!state.normalBounds) state.normalBounds = mainWindow.getBounds();
    const display = screen.getDisplayMatching(mainWindow.getBounds());
    const area = display.workArea;
    const full = display.bounds;
    const range = compactRange();
    const width = readCompactWidth();
    const x = side === 'left' ? full.x : full.x + full.width - width;
    state.compactSide = side;
    state.snapGuard = true;
    mainWindow.setMinimumSize(range.min, 400);
    mainWindow.setBounds({ x, y: area.y, width, height: area.height });
    mainWindow.setResizable(true);
    mainWindow.setMovable(false);
    mainWindow.setAlwaysOnTop(true);
    syncAppbar();
    setTimeout(() => {
      state.snapGuard = false;
    }, 300);
    if (!state.compactKeepTimer) {
      state.compactKeepTimer = setInterval(() => {
        const win = state.mainWindow;
        if (win && !win.isDestroyed() && !state.otherFullscreen && !win.isAlwaysOnTop()) {
          win.setAlwaysOnTop(true);
        }
      }, 1500);
    }
    return { ok: true, compact: true };
  }
  if (state.compactKeepTimer) {
    clearInterval(state.compactKeepTimer);
    state.compactKeepTimer = null;
  }
  state.compactSide = null;
  stopAppbar();
  if (state.hiddenForFullscreen) {
    state.hiddenForFullscreen = false;
    mainWindow.show();
  }
  state.snapGuard = true;
  mainWindow.setAlwaysOnTop(false);
  mainWindow.setResizable(true);
  mainWindow.setMovable(true);
  mainWindow.setMinimumSize(980, 620);
  setTimeout(() => {
    state.snapGuard = false;
  }, 300);
  if (state.normalBounds) {
    mainWindow.setBounds(state.normalBounds);
    state.normalBounds = null;
  }
  return { ok: true, compact: false };
}

module.exports = { compactRange, readCompactWidth, saveCompactWidth, setCompact };
