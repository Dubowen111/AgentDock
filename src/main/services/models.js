const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { dialog, app } = require('electron');
const { CLAUDE_DIR } = require('../paths');
const { readSettings, writeSettings } = require('./settings');
const { readJsonFile } = require('../util/json');
const { vsCodeExe } = require('./launcher');

function modelDisplayName(data) {
  const env = (data && data.env) || {};
  const text = [
    env.ANTHROPIC_BASE_URL,
    env.ANTHROPIC_DEFAULT_SONNET_MODEL,
    env.ANTHROPIC_DEFAULT_OPUS_MODEL,
    env.ANTHROPIC_DEFAULT_HAIKU_MODEL
  ].join(' ');
  if (/deepseek/i.test(text)) return 'DeepSeek';
  if (/bigmodel|zhipu|glm/i.test(text)) return 'GLM';
  if (/moonshot|kimi/i.test(text)) return 'Kimi';
  if (/dashscope|qwen|tongyi/i.test(text)) return 'Qwen';
  if (/openai|gpt/i.test(text)) return 'OpenAI';
  const model = env.ANTHROPIC_DEFAULT_OPUS_MODEL || env.ANTHROPIC_DEFAULT_SONNET_MODEL || '';
  return String(model).replace(/\[[^\]]*\]/g, '');
}

function modelDetail(data) {
  const env = (data && data.env) || {};
  return (
    env.ANTHROPIC_DEFAULT_OPUS_MODEL ||
    env.ANTHROPIC_DEFAULT_SONNET_MODEL ||
    env.ANTHROPIC_DEFAULT_HAIKU_MODEL ||
    ''
  );
}

function listModels() {
  const models = [];
  const aliases = readSettings().modelNames || {};
  let names = [];
  try {
    names = fs.readdirSync(CLAUDE_DIR);
  } catch (err) {
    return { active: 'settings.json', models };
  }
  for (const name of names) {
    if (!/^settings(\.json.*|\..+\.json)$/i.test(name)) continue;
    const data = readJsonFile(path.join(CLAUDE_DIR, name));
    if (!data) continue;
    let label = modelDisplayName(data);
    if (!label) {
      const m = name.match(/^settings\.(.+)\.json/i) || name.match(/^settings\.json(.+)$/i);
      label = (m && m[1]) || name;
    }
    models.push({
      file: name,
      name: aliases[name] || label,
      defaultName: label,
      detail: modelDetail(data),
      active: name === 'settings.json'
    });
  }
  models.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || a.name.localeCompare(b.name, 'zh-CN'));
  return { active: 'settings.json', models };
}

function applyModel(file) {
  if (typeof file !== 'string' || !file) return { ok: false, error: '无效的文件' };
  const nameOnly = path.basename(file);
  const target = path.join(CLAUDE_DIR, nameOnly);
  if (!fs.existsSync(target)) return { ok: false, error: '文件不存在' };
  if (nameOnly === 'settings.json') return { ok: true, list: listModels() };
  const active = path.join(CLAUDE_DIR, 'settings.json');
  const aliases = Object.assign({}, readSettings().modelNames || {});
  let backup = null;
  try {
    if (fs.existsSync(active)) {
      const data = readJsonFile(active) || {};
      let label = String(aliases['settings.json'] || modelDisplayName(data) || 'model').replace(/[\\/:*?"<>|\s]/g, '') || 'model';
      backup = path.join(CLAUDE_DIR, 'settings.json' + label);
      let n = 2;
      while (fs.existsSync(backup)) {
        backup = path.join(CLAUDE_DIR, 'settings.json' + label + n++);
      }
      fs.renameSync(active, backup);
    }
    try {
      fs.renameSync(target, active);
    } catch (err) {
      if (backup && fs.existsSync(backup)) fs.renameSync(backup, active);
      throw err;
    }
    const next = {};
    for (const key of Object.keys(aliases)) {
      if (key === nameOnly) next['settings.json'] = aliases[key];
      else if (key === 'settings.json') {
        if (backup) next[path.basename(backup)] = aliases[key];
      } else {
        next[key] = aliases[key];
      }
    }
    writeSettings({ modelNames: next });
    return { ok: true, list: listModels() };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function modelShortName(key) {
  const m = /^claude-(haiku|sonnet|opus)-/i.exec(String(key || ''));
  return m ? m[1].toLowerCase() : '';
}

function readModelConfig() {
  const file = path.join(CLAUDE_DIR, 'settings.json');
  const data = readJsonFile(file) || {};
  const overrides = data.modelOverrides && typeof data.modelOverrides === 'object' ? data.modelOverrides : {};
  return { file, data, model: typeof data.model === 'string' ? data.model : '', overrides };
}

function listModelVersions() {
  const { model, overrides } = readModelConfig();
  const aliases = readSettings().modelAliases || {};
  const versions = [];
  for (const key of Object.keys(overrides)) {
    const actual = overrides[key];
    if (typeof actual !== 'string' || !actual) continue;
    const shortName = modelShortName(key);
    versions.push({
      key,
      model: actual,
      alias: aliases[actual] || '',
      active: model === key || model === actual || (shortName && model === shortName)
    });
  }
  return { model, versions };
}

function setModelVersion(key) {
  if (typeof key !== 'string' || !key) return { ok: false, error: '无效的模型版本' };
  const { file, data, overrides } = readModelConfig();
  if (!Object.prototype.hasOwnProperty.call(overrides, key)) return { ok: false, error: '模型版本不存在' };
  data.model = key;
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function createModel(name) {
  const label = String(name || '').trim();
  if (!label) return { ok: false, error: '请输入显示名称' };
  const base = label.replace(/[\\/:*?"<>|\s]+/g, '');
  if (!base) return { ok: false, error: '名称无效' };
  let file = 'settings.json' + base;
  let n = 2;
  while (fs.existsSync(path.join(CLAUDE_DIR, file))) file = 'settings.json' + base + n++;
  const skeleton = {
    env: {
      ANTHROPIC_BASE_URL: '',
      ANTHROPIC_AUTH_TOKEN: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: '',
      ANTHROPIC_DEFAULT_SONNET_MODEL: '',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: ''
    }
  };
  try {
    fs.writeFileSync(path.join(CLAUDE_DIR, file), JSON.stringify(skeleton, null, 2));
    const names = Object.assign({}, readSettings().modelNames || {});
    names[file] = label;
    writeSettings({ modelNames: names });
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true, file, name: label };
}

async function pickIcon(parent) {
  const res = await dialog.showOpenDialog(parent, {
    title: '选择模型图标',
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'ico', 'bmp'] }],
    properties: ['openFile']
  });
  if (!res || res.canceled || !res.filePaths.length) return { ok: false, error: '已取消' };
  const src = res.filePaths[0];
  const dir = path.join(app.getPath('userData'), 'model-icons');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, 'icon-' + Date.now().toString(36) + (path.extname(src) || '.png'));
  try {
    fs.copyFileSync(src, dest);
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true, path: dest };
}

function editModel(file, notify) {
  const nameOnly = path.basename(String(file || ''));
  const target = path.join(CLAUDE_DIR, nameOnly);
  if (!nameOnly || !fs.existsSync(target)) return { ok: false, error: '文件不存在' };
  const fail = (msg) => notify('notice', '打开 VS Code 失败: ' + msg);
  try {
    const exe = vsCodeExe();
    const child = exe
      ? spawn(exe, [target], { detached: true, stdio: 'ignore', windowsHide: true })
      : spawn('code', [target], { shell: true, detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', (err) => fail(err.message));
    if (!exe) child.on('exit', (code) => { if (code !== 0) fail('未找到 VS Code，请确认已安装并加入 PATH'); });
    child.unref();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function defaults() {
  const data = readJsonFile(path.join(CLAUDE_DIR, 'settings.json')) || {};
  const env = data.env || {};
  return {
    options: [env.ANTHROPIC_DEFAULT_HAIKU_MODEL, env.ANTHROPIC_DEFAULT_SONNET_MODEL, env.ANTHROPIC_DEFAULT_OPUS_MODEL]
      .filter((v) => typeof v === 'string' && v),
    subagentModel: typeof env.CLAUDE_CODE_SUBAGENT_MODEL === 'string' ? env.CLAUDE_CODE_SUBAGENT_MODEL : '',
    effort: typeof env.CLAUDE_CODE_EFFORT_LEVEL === 'string' ? env.CLAUDE_CODE_EFFORT_LEVEL : ''
  };
}

function setDefaults(patch) {
  const target = path.join(CLAUDE_DIR, 'settings.json');
  const data = readJsonFile(target);
  if (!data) return { ok: false, error: 'settings.json 不存在或格式错误' };
  const env = Object.assign({}, data.env || {});
  if (patch && typeof patch.subagentModel === 'string') {
    if (patch.subagentModel) env.CLAUDE_CODE_SUBAGENT_MODEL = patch.subagentModel;
    else delete env.CLAUDE_CODE_SUBAGENT_MODEL;
  }
  if (patch && typeof patch.effort === 'string') {
    if (patch.effort) env.CLAUDE_CODE_EFFORT_LEVEL = patch.effort;
    else delete env.CLAUDE_CODE_EFFORT_LEVEL;
  }
  data.env = env;
  try {
    fs.writeFileSync(target, JSON.stringify(data, null, 2));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = {
  listModels,
  listModelVersions,
  setModelVersion,
  applyModel,
  createModel,
  pickIcon,
  editModel,
  defaults,
  setDefaults,
  modelDisplayName
};
