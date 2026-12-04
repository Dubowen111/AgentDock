const { app, BrowserWindow } = require('electron');
const { migrateUserData, readSettings } = require('./services/settings');
const { createWindow } = require('./windows/main-window');
const chat = require('./services/chat');
const { register } = require('./ipc');
const diagLog = require('./diag-log');
const usage = require('./services/usage');

migrateUserData();
diagLog.init();
usage.init();

try {
  if (readSettings().lowMemory !== false) {
    app.commandLine.appendSwitch('enable-low-end-device-mode');
    app.disableHardwareAcceleration();
  }
} catch (err) {}

register();

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  chat.killAll();
  usage.quota.stopAutoRefresh();
  app.quit();
});
