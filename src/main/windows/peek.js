const { BrowserWindow, screen } = require('electron');
const { state, sendToRenderer } = require('../state');
const { readSettings } = require('../services/settings');
const { PRELOAD_FILE } = require('../paths');

function sendToPeek(channel, payload) {
  const peekWin = state.peekWin;
  if (peekWin && !peekWin.isDestroyed()) {
    peekWin.webContents.send(channel, payload);
  }
}

function closePeekWindow() {
  if (state.peekWin && !state.peekWin.isDestroyed()) {
    state.peekWin.destroy();
  }
  state.peekWin = null;
  state.peekLoaded = false;
  state.peekPendingInit = null;
}

function handlePeek(open, payload) {
  const mainWindow = state.mainWindow;
  if (!mainWindow || mainWindow.isDestroyed() || !state.compactSide) return { ok: false };
  if (open) {
    const bounds = mainWindow.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    const st = readSettings();
    const cfgW = Number(st.peekWidth);
    const cfgH = Number(st.peekHeight);
    const width = Number.isFinite(cfgW) ? Math.max(240, Math.min(1200, cfgW)) : Math.max(240, Math.min(720, area.width - bounds.width - 24));
    const height = Number.isFinite(cfgH) ? Math.max(200, Math.min(1000, cfgH)) : Math.max(200, Math.round(area.height / 2));
    let x = state.compactSide === 'left' ? bounds.x + bounds.width : bounds.x - width;
    x = Math.max(area.x, Math.min(x, area.x + area.width - width));
    const topOffset = payload && payload.topOffset ? Math.round(payload.topOffset) : 24;
    const bottomOffset = payload && payload.bottomOffset ? Math.round(payload.bottomOffset) : topOffset + 49;
    let y = bounds.y + topOffset;
    if (y + height > area.y + area.height) {
      y = bounds.y + bottomOffset - height;
    }
    y = Math.min(area.y + area.height - height, Math.max(area.y, y));
    if (state.peekWin && !state.peekWin.isDestroyed()) {
      state.peekWin.setBounds({ x, y, width, height });
      if (state.peekLoaded) {
        sendToPeek('peek:init', payload);
      } else {
        state.peekPendingInit = payload;
      }
      if (!state.peekWin.isVisible()) state.peekWin.showInactive();
      return { ok: true };
    }
    state.peekPendingInit = payload;
    state.peekLoaded = false;
    const peekWin = new BrowserWindow({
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
        preload: PRELOAD_FILE,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
        backgroundThrottling: false
      }
    });
    state.peekWin = peekWin;
    peekWin.loadFile('peek.html');
    peekWin.on('closed', () => {
      if (state.peekWin !== peekWin) return;
      state.peekWin = null;
      state.peekLoaded = false;
      state.peekPendingInit = null;
      sendToRenderer('peek:closed', true);
    });
    return { ok: true };
  }
  closePeekWindow();
  return { ok: true };
}

function onReady() {
  state.peekLoaded = true;
  if (state.peekWin && !state.peekWin.isDestroyed() && !state.peekWin.isVisible()) {
    state.peekWin.showInactive();
  }
  if (state.peekPendingInit) {
    sendToPeek('peek:init', state.peekPendingInit);
    state.peekPendingInit = null;
  }
}

function onHover(inside) {
  sendToRenderer('peek:hover', inside);
}

function onTitle(title) {
  sendToPeek('peek:title', title);
}

function onSubmit(text) {
  const value = String(text || '');
  if (value.trim()) sendToRenderer('peek:submit', value);
}

module.exports = { sendToPeek, closePeekWindow, handlePeek, onReady, onHover, onTitle, onSubmit };
