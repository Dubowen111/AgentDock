const { BrowserWindow, screen } = require('electron');
const { state, sendToRenderer } = require('../state');
const { PRELOAD_FILE, ICON_FILE } = require('../paths');
const { compactRange, saveCompactWidth } = require('./compact');
const { syncAppbar, stopAppbar } = require('./appbar');
const { startFullscreenWatcher, stopFullscreenWatcher } = require('./fullscreen');
const { closePeekWindow } = require('./peek');

let metricsHooked = false;

function snapCompactBounds() {
  const current = state.mainWindow;
  if (!current || current.isDestroyed() || !state.compactSide || current.isMaximized() || state.peeking) return;
  const bounds = current.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const area = display.workArea;
  const full = display.bounds;
  const { min, max } = compactRange();
  const width = Math.min(max, Math.max(min, bounds.width));
  const x = state.compactSide === 'left' ? full.x : full.x + full.width - width;
  if (bounds.x === x && bounds.y === area.y && bounds.width === width && bounds.height === area.height) return;
  state.snapGuard = true;
  current.setBounds({ x, y: area.y, width, height: area.height });
  setTimeout(() => {
    state.snapGuard = false;
  }, 250);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 620,
    frame: false,
    icon: ICON_FILE,
    backgroundColor: '#f3f4f8',
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD_FILE,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });
  state.mainWindow = win;
  if (!metricsHooked) {
    metricsHooked = true;
    screen.on('display-metrics-changed', () => {
      snapCompactBounds();
    });
  }
  win.loadFile('index.html');
  win.on('maximize', () => sendToRenderer('window:maximized', true));
  win.on('unmaximize', () => sendToRenderer('window:maximized', false));
  win.on('resize', () => {
    const mainWindow = state.mainWindow;
    if (!mainWindow || !state.compactSide || mainWindow.isMaximized() || state.peeking) return;
    clearTimeout(state.resizeSnapTimer);
    state.resizeSnapTimer = setTimeout(() => {
      const current = state.mainWindow;
      if (!current || !state.compactSide || state.snapGuard || current.isMaximized() || state.peeking) return;
      const { min, max } = compactRange();
      const width = Math.min(max, Math.max(min, current.getBounds().width));
      saveCompactWidth(width);
      snapCompactBounds();
      syncAppbar();
    }, 220);
  });
  win.on('closed', () => {
    stopFullscreenWatcher();
    stopAppbar();
    closePeekWindow();
    state.mainWindow = null;
  });
  startFullscreenWatcher();
}

function minimize() {
  const win = state.mainWindow;
  if (win && !win.isDestroyed()) win.minimize();
}

function toggleMax() {
  const win = state.mainWindow;
  if (!win || win.isDestroyed()) return false;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
  return win.isMaximized();
}

function closeWindow() {
  const win = state.mainWindow;
  if (win && !win.isDestroyed()) win.close();
}

module.exports = { createWindow, minimize, toggleMax, closeWindow };
