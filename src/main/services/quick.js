const fs = require('fs');
const { QUICK_FILE } = require('../paths');

function load() {
  try {
    const data = JSON.parse(fs.readFileSync(QUICK_FILE, 'utf8'));
    if (Array.isArray(data)) return data;
  } catch (err) {}
  return [
    { label: '清空上下文', command: '/clear' },
    { label: '压缩上下文', command: '/compact' },
    { label: '切换模型', command: '/model' },
    { label: '初始化项目', command: '/init' },
    { label: '查看帮助', command: '/help' }
  ];
}

function save(list) {
  const clean = (Array.isArray(list) ? list : [])
    .filter((item) => item && String(item.command || '').trim())
    .map((item) => {
      const command = String(item.command).trim();
      return { label: String(item.label || '').trim() || command, command, folder: item.folder === true };
    });
  fs.writeFileSync(QUICK_FILE, JSON.stringify(clean, null, 2));
  return clean;
}

module.exports = { load, save };
