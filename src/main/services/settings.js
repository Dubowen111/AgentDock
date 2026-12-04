const path = require('path');
const fs = require('fs');
const { app } = require('electron');

function migrateUserData() {
  const oldDir = path.join(app.getPath('appData'), 'my-claude-cli');
  const newDir = path.join(app.getPath('appData'), 'agentdock');
  if (fs.existsSync(newDir) || !fs.existsSync(oldDir)) return;
  try {
    fs.mkdirSync(newDir, { recursive: true });
    for (const item of ['settings.json', 'attachments', 'model-icons']) {
      const src = path.join(oldDir, item);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(newDir, item), { recursive: true });
    }
  } catch (err) {}
}

function settingsFile() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {};
  } catch (err) {
    return {};
  }
}

function writeSettings(patch) {
  const data = Object.assign(readSettings(), patch || {});
  fs.writeFileSync(settingsFile(), JSON.stringify(data, null, 2));
  return data;
}

function attachmentDir() {
  const custom = String((readSettings().shotDir || '')).trim();
  const dir = custom || path.join(app.getPath('userData'), 'attachments');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

module.exports = {
  migrateUserData,
  settingsFile,
  readSettings,
  writeSettings,
  attachmentDir
};
