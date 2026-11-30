const path = require('path');
const os = require('os');

const APP_ROOT = path.join(__dirname, '..', '..');
const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const QUICK_FILE = path.join(APP_ROOT, 'quick-commands.json');
const SKILLS_DIR = path.join(CLAUDE_DIR, 'skills');
const PRELOAD_FILE = path.join(APP_ROOT, 'preload.js');
const ICON_FILE = path.join(APP_ROOT, 'app-icon.png');
const APPBAR_SCRIPT = path.join(APP_ROOT, 'appbar.ps1');
const FULLSCREEN_SCRIPT = path.join(APP_ROOT, 'fullscreen-monitor.ps1');
const POEM_XLSX = path.join(APP_ROOT, '毛主席诗词汇总.xlsx');

module.exports = {
  APP_ROOT,
  CLAUDE_DIR,
  QUICK_FILE,
  SKILLS_DIR,
  PRELOAD_FILE,
  ICON_FILE,
  APPBAR_SCRIPT,
  FULLSCREEN_SCRIPT,
  POEM_XLSX
};
