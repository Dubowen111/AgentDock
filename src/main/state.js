const state = {
  mainWindow: null,
  normalBounds: null,
  compactKeepTimer: null,
  compactSide: null,
  snapGuard: false,
  saveWidthTimer: null,
  resizeSnapTimer: null,
  otherFullscreen: false,
  hiddenForFullscreen: false,
  fullscreenProc: null,
  appbarProc: null,
  appbarWidth: 0,
  peekBounds: null,
  peekWidth: 0,
  peeking: false,
  peekWin: null,
  peekLoaded: false,
  peekPendingInit: null
};

function sendToRenderer(channel, payload) {
  const win = state.mainWindow;
  if (win && !win.isDestroyed()) {
    win.webContents.send(channel, payload);
  }
}

module.exports = { state, sendToRenderer };
