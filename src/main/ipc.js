const { ipcMain } = require('electron');
const { readSettings, writeSettings } = require('./services/settings');
const quickService = require('./services/quick');
const sessions = require('./services/sessions');
const files = require('./services/files');
const launcher = require('./services/launcher');
const models = require('./services/models');
const poems = require('./services/poems');
const skills = require('./services/skills');
const chat = require('./services/chat');
const slash = require('./services/slash');
const usage = require('./services/usage');
const { state, sendToRenderer } = require('./state');
const mainWindowApi = require('./windows/main-window');
const compact = require('./windows/compact');
const peek = require('./windows/peek');

function register() {
  ipcMain.handle('window:minimize', () => mainWindowApi.minimize());

  ipcMain.handle('window:toggle-max', () => mainWindowApi.toggleMax());

  ipcMain.handle('window:close', () => mainWindowApi.closeWindow());

  ipcMain.handle('window:compact', (event, side) => compact.setCompact(side));

  ipcMain.handle('window:peek', (event, open, payload) => peek.handlePeek(open, payload));

  ipcMain.on('peek:ready', () => peek.onReady());

  ipcMain.on('peek:hover', (event, inside) => peek.onHover(inside));

  ipcMain.on('peek:title', (event, title) => peek.onTitle(title));

  ipcMain.on('peek:submit', (event, text) => peek.onSubmit(text));

  ipcMain.handle('settings:load', () => readSettings());

  ipcMain.handle('settings:save', (event, patch) => writeSettings(patch));

  ipcMain.handle('history:list', () => sessions.listAllSessions());

  ipcMain.handle('session:history', (event, payload) => sessions.readSessionEvents(payload && payload.key, payload && payload.id));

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

  ipcMain.handle('models:versions', () => models.listModelVersions());

  ipcMain.handle('models:set-version', (event, key) => {
    const res = models.setModelVersion(key);
    usage.quota.invalidate();
    return res;
  });

  ipcMain.handle('models:apply', (event, file) => {
    const res = models.applyModel(file);
    usage.quota.invalidate();
    return res;
  });

  ipcMain.handle('models:create', (event, name) => models.createModel(name));

  ipcMain.handle('models:pick-icon', () => models.pickIcon(state.mainWindow));

  ipcMain.handle('models:edit', (event, file) => models.editModel(file, sendToRenderer));

  ipcMain.handle('poems:load', () => poems.load());

  ipcMain.handle('poems:fonts', () => poems.fonts());

  ipcMain.handle('models:defaults', () => models.defaults());

  ipcMain.handle('models:set-defaults', (event, patch) => models.setDefaults(patch));

  ipcMain.handle('skills:list', () => skills.list());

  ipcMain.handle('chat:send', (event, payload) => chat.send(payload));

  ipcMain.handle('slash:run', (event, payload) => slash.run(payload));

  ipcMain.handle('usage:get-quota', () => usage.quota.getQuota(false));

  ipcMain.handle('usage:refresh-quota', () => usage.quota.getQuota(true));

  ipcMain.handle('usage:query', (event, payload) => usage.query(payload));

  ipcMain.handle('usage:history', (event, payload) => usage.history(payload));

  ipcMain.handle('usage:get-pricing', () => usage.pricing.list());

  ipcMain.handle('usage:save-pricing', (event, models) => usage.pricing.save(models));

  ipcMain.handle('usage:providers', () => usage.providers.PROVIDERS);

  ipcMain.handle('chat:interrupt', (event, id) => chat.interrupt(id));

  ipcMain.on('chat:close', (event, id) => chat.close(id));
}

module.exports = { register };
