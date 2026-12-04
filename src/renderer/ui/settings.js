import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { modelIconSrc } from '../core/format.js';
import { showContextMenu, hideContextMenu } from './context-menu.js';
import { insertText } from '../prompt/input.js';
import { renderQuickEditor } from '../quick/editor.js';
import { ensureAppearanceBuilt, renderAppearanceValues, renderAppearanceSchemes, filterAppearance } from './appearance.js';
import { fillSizeInputs } from './layout.js';
import { refreshLogPanel } from '../core/diag/settings-panel.js';
import { renderUsagePanel } from './usage-panel.js';

export function switchSettingsTab(tab) {
  for (const btn of els.settingsTabs.querySelectorAll('.settings-tab')) {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  }
  document.getElementById('settings-model').classList.toggle('hidden', tab !== 'model');
  document.getElementById('settings-quick').classList.toggle('hidden', tab !== 'quick');
  els.settingsPerf.classList.toggle('hidden', tab !== 'perf');
  els.settingsAppearance.classList.toggle('hidden', tab !== 'appearance');
  els.settingsPath.classList.toggle('hidden', tab !== 'path');
  els.settingsUsage.classList.toggle('hidden', tab !== 'usage');
  document.getElementById('settings-log').classList.toggle('hidden', tab !== 'log');
  if (tab === 'quick') {
    els.quickFolderName.value = state.quickFolderName;
    renderQuickEditor(state.quick || []);
  }
  if (tab === 'perf') els.lowMemory.checked = state.lowMemory;
  if (tab === 'appearance') {
    ensureAppearanceBuilt();
    renderAppearanceValues();
    renderAppearanceSchemes();
    fillSizeInputs();
    els.appearanceSearch.value = '';
    filterAppearance();
  }
  if (tab === 'path') els.shotDir.value = state.shotDir || '';
  if (tab === 'usage') renderUsagePanel();
  if (tab === 'log') refreshLogPanel();
}

export function showSettings() {
  els.settingsModal.classList.remove('hidden');
  switchSettingsTab('model');
  loadModelVersions();
  loadModels();
}

export function hideSettings() {
  els.settingsModal.classList.add('hidden');
}

export async function refreshModelChip() {
  const data = await ipc.listModels();
  const active = data.models.find((m) => m.active);
  state.activeModelName = active ? active.name : '';
  els.modelChipName.textContent = active ? active.name : '未设置模型';
  els.modelChip.title = active ? '当前配置：' + active.name + '（点击切换）' : '未找到模型设置文件';
  const emptyIcon = modelIconSrc(state.activeModelName);
  for (const t of state.tabs) {
    if (t.kind !== 'chat') continue;
    const img = t.log.querySelector('.chat-empty img');
    if (img) img.src = emptyIcon;
  }
  refreshModelDefaults();
}

const EFFORT_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];
const EFFORT_LABELS = { low: '低', medium: '中', high: '高', xhigh: '超高', max: '最高' };

async function refreshModelDefaults() {
  const d = await ipc.modelDefaults();
  if (!d) return;
  const subagent = document.getElementById('subagent-model-select');
  if (subagent) {
    subagent.innerHTML = '';
    if (!d.subagentModel || !d.options.includes(d.subagentModel)) {
      subagent.appendChild(new Option(d.subagentModel || '默认模型', d.subagentModel || ''));
    }
    for (const name of d.options) subagent.appendChild(new Option(name, name));
    subagent.value = d.subagentModel;
  }
  if (EFFORT_LEVELS.indexOf(d.effort) < 0) saveModelDefaults({ effort: EFFORT_LEVELS[1] });
}

async function saveModelDefaults(patch) {
  const res = await ipc.setModelDefaults(patch);
  if (!res || !res.ok) showToast('保存失败: ' + ((res && res.error) || '未知错误'));
  refreshModelDefaults();
}

const subagentModelSelect = document.getElementById('subagent-model-select');
if (subagentModelSelect) {
  subagentModelSelect.addEventListener('change', () => saveModelDefaults({ subagentModel: subagentModelSelect.value }));
}

const COMPACT_OPTIONS = [
  { v: '100000', label: '0.1M' },
  { v: '200000', label: '0.2M' },
  { v: '400000', label: '0.4M' },
  { v: '800000', label: '0.8M' },
  { v: '1000000', label: '1M' }
];

function makeOptRow(label) {
  const row = document.createElement('div');
  row.className = 'model-opt-row';
  const name = document.createElement('span');
  name.className = 'model-opt-label';
  name.textContent = label;
  row.appendChild(name);
  return row;
}

function buildModelOptions(versions, defaults, compactValue) {
  const box = document.createElement('div');
  box.className = 'model-opt-list';

  const versionRow = makeOptRow('模型版本');
  const versionSelect = document.createElement('select');
  versionSelect.className = 'model-opt-select';
  versionSelect.setAttribute('aria-label', '模型版本');
  if (!versions.length) {
    versionSelect.appendChild(new Option('无模型版本', ''));
    versionSelect.disabled = true;
  } else {
    for (const v of versions) versionSelect.appendChild(new Option(v.alias || v.model, v.key));
    const active = versions.find((v) => v.active);
    versionSelect.value = active ? active.key : '';
  }
  versionSelect.addEventListener('change', async () => {
    const key = versionSelect.value;
    if (!key) return;
    const res = await ipc.setModelVersion(key);
    if (!res || !res.ok) {
      showToast('切换失败: ' + ((res && res.error) || '未知错误'));
      return;
    }
    showToast('已切换模型版本');
    refreshModelChip();
  });
  versionRow.appendChild(versionSelect);
  box.appendChild(versionRow);

  const compactRow = makeOptRow('上下文');
  const compactSelect = document.createElement('select');
  compactSelect.className = 'model-opt-select';
  compactSelect.setAttribute('aria-label', '上下文');
  for (const opt of COMPACT_OPTIONS) compactSelect.appendChild(new Option(opt.label, opt.v));
  compactSelect.value = COMPACT_OPTIONS.some((o) => o.v === compactValue) ? compactValue : '200000';
  if (!COMPACT_OPTIONS.some((o) => o.v === compactValue)) ipc.saveSettings({ chatAutocompact: '200000' });
  compactSelect.title = '自动压缩上下文大小（--autocompact ' + compactSelect.value + '）\n新会话生效';
  compactSelect.addEventListener('change', async () => {
    await ipc.saveSettings({ chatAutocompact: compactSelect.value });
    compactSelect.title = '自动压缩上下文大小（--autocompact ' + compactSelect.value + '）\n新会话生效';
    showToast('自动压缩：' + compactSelect.selectedOptions[0].textContent + '（新会话生效）');
  });
  compactRow.appendChild(compactSelect);
  box.appendChild(compactRow);

  const effortRow = makeOptRow('思考强度');
  effortRow.title = 'CLAUDE_CODE_EFFORT_LEVEL';
  const effortSelect = document.createElement('input');
  effortSelect.type = 'range';
  effortSelect.className = 'model-opt-range';
  effortSelect.min = '0';
  effortSelect.max = String(EFFORT_LEVELS.length - 1);
  effortSelect.step = '1';
  effortSelect.setAttribute('aria-label', '思考强度');
  const idx = EFFORT_LEVELS.indexOf(defaults && defaults.effort);
  effortSelect.value = String(idx >= 0 ? idx : 1);
  const effortValue = document.createElement('span');
  effortValue.className = 'model-opt-value';
  const syncEffort = () => {
    const current = Number(effortSelect.value) || 0;
    effortValue.textContent = EFFORT_LABELS[EFFORT_LEVELS[current]] || '';
    effortRow.title = '思考强度：' + effortValue.textContent + ' (' + (current + 1) + '/' + EFFORT_LEVELS.length + ')\nCLAUDE_CODE_EFFORT_LEVEL=' + EFFORT_LEVELS[current];
  };
  syncEffort();
  effortSelect.addEventListener('input', syncEffort);
  effortSelect.addEventListener('change', () => {
    saveModelDefaults({ effort: EFFORT_LEVELS[Number(effortSelect.value)] || 'medium' });
  });
  effortRow.append(effortSelect, effortValue);
  box.appendChild(effortRow);

  return box;
}

async function applyModelFile(model) {
  if (model.active) return;
  const res = await ipc.applyModel(model.file);
  if (!res || !res.ok) {
    showToast('切换失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  showToast('已切换到 ' + model.name);
  refreshModelChip();
  if (els.settingsModal.classList.contains('hidden')) return;
  loadModelVersions();
  loadModels();
}

async function applyModelVersion(version) {
  if (version.active) return;
  const res = await ipc.setModelVersion(version.key);
  if (!res || !res.ok) {
    showToast('切换失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  showToast('已切换到 ' + (version.alias || version.model));
  if (els.settingsModal.classList.contains('hidden')) return;
  loadModelVersions();
}

export function showModelMenu() {
  if (!els.ctxMenu.classList.contains('hidden')) {
    hideContextMenu();
    return;
  }
  Promise.all([ipc.listModels(), ipc.listModelVersions(), ipc.modelDefaults(), ipc.loadSettings()]).then(([data, versionData, defaults, settings]) => {
    if (!data.models.length) {
      showToast('未找到模型设置文件');
      return;
    }
    const items = data.models.map((m) => ({
      label: m.name,
      active: m.active,
      run: () => applyModelFile(m)
    }));
    items.push({ sep: true });
    items.push({ node: buildModelOptions((versionData && versionData.versions) || [], defaults, settings && settings.chatAutocompact) });
    const rect = els.modelChip.getBoundingClientRect();
    showContextMenu(items, rect.right - 260, rect.top - 4, true, 260);
  });
}

export function showSkillMenu() {
  if (!els.ctxMenu.classList.contains('hidden')) {
    hideContextMenu();
    return;
  }
  ipc.listSkills().then((list) => {
    if (!list.length) {
      showToast('未找到技能');
      return;
    }
    const items = list.map((s) => ({
      label: '/' + s.name,
      desc: s.summary || s.description || '',
      detail: s.detail || '',
      run: () => insertText('/' + s.name + ' '),
      oncontext: (e) => showSkillContext(s, e)
    }));
    const rect = els.skillBtn.getBoundingClientRect();
    showContextMenu(items, rect.left, rect.top - 4, true, state.uiSizes.skillMenuWidth, state.uiSizes.skillMenuHeight, 'skill-menu');
  });
}

function showSkillContext(s, e) {
  showContextMenu([
    {
      label: '资源管理器打开',
      run: () => ipc.openWith(s.dir, 'explorer')
    },
    {
      label: '编辑',
      desc: '系统默认程序打开 SKILL.md',
      run: () => ipc.openWith(s.file, 'default')
    }
  ], e.clientX, e.clientY, false, 190);
}

function startModelRename(li, nameEl, model) {
  if (li.querySelector('.model-rename')) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'model-rename';
  input.value = model.name;
  nameEl.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const value = input.value.trim();
    if (save && value !== model.name) {
      const names = Object.assign({}, state.modelNames);
      if (value && value !== model.defaultName) names[model.file] = value;
      else delete names[model.file];
      state.modelNames = names;
      await ipc.saveSettings({ modelNames: names });
      refreshModelChip();
    }
    loadModels();
  };
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      finish(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      finish(false);
    }
  });
  input.addEventListener('blur', () => finish(true));
}

export async function loadModelVersions() {
  const list = document.getElementById('model-version-list');
  if (!list) return;
  list.innerHTML = '';
  const data = await ipc.listModelVersions();
  const versions = (data && data.versions) || [];
  if (!versions.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'settings.json 中未配置 modelOverrides';
    list.appendChild(li);
    return;
  }
  for (const version of versions) {
    const li = document.createElement('li');
    if (version.active) li.className = 'active';
    const btn = document.createElement('button');
    btn.className = 'model-btn';
    const name = document.createElement('div');
    name.className = 'model-name';
    name.textContent = version.model;
    const key = document.createElement('div');
    key.className = 'model-file';
    key.textContent = version.key;
    btn.append(name, key);
    btn.addEventListener('click', () => applyModelVersion(version));
    li.appendChild(btn);
    if (version.active) {
      const tag = document.createElement('span');
      tag.className = 'model-active';
      tag.textContent = '使用中';
      li.appendChild(tag);
    }
    const alias = document.createElement('input');
    alias.type = 'text';
    alias.className = 'model-alias';
    alias.value = version.alias;
    alias.placeholder = version.model;
    alias.title = '显示别名（仅本应用使用）';
    const saveAlias = async () => {
      const value = alias.value.trim();
      if (value === version.alias) return;
      version.alias = value;
      const aliases = Object.assign({}, state.modelAliases);
      if (value) aliases[version.model] = value;
      else delete aliases[version.model];
      state.modelAliases = aliases;
      await ipc.saveSettings({ modelAliases: aliases });
      refreshModelChip();
    };
    alias.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        alias.blur();
      } else if (e.key === 'Escape') {
        alias.value = version.alias;
        alias.blur();
      }
    });
    alias.addEventListener('blur', saveAlias);
    li.appendChild(alias);
    list.appendChild(li);
  }
}

export async function loadModels() {
  els.modelList.innerHTML = '';
  const data = await ipc.listModels();
  if (!data.models.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = '未找到模型设置文件';
    els.modelList.appendChild(li);
    return;
  }
  for (const model of data.models) {
    const li = document.createElement('li');
    if (model.active) li.className = 'active';
    const btn = document.createElement('button');
    btn.className = 'model-btn';
    const name = document.createElement('div');
    name.className = 'model-name';
    name.textContent = model.name;
    const file = document.createElement('div');
    file.className = 'model-file';
    file.textContent = model.file;
    btn.append(name, file);
    btn.addEventListener('click', () => applyModelFile(model));
    li.appendChild(btn);
    if (model.active) {
      const tag = document.createElement('span');
      tag.className = 'model-active';
      tag.textContent = '使用中';
      li.appendChild(tag);
    }
    const edit = document.createElement('button');
    edit.className = 'model-tool';
    edit.textContent = '编辑';
    edit.addEventListener('click', async () => {
      const res = await ipc.editModel(model.file);
      if (!res || !res.ok) showToast('打开 VS Code 失败: ' + ((res && res.error) || '未知错误'));
    });
    const rename = document.createElement('button');
    rename.className = 'model-tool';
    rename.textContent = '重命名';
    rename.addEventListener('click', () => startModelRename(li, name, model));
    const iconPreview = document.createElement('img');
    iconPreview.className = 'model-icon-preview';
    iconPreview.src = modelIconSrc(model.name);
    iconPreview.title = '对话页图标';
    const pickIcon = document.createElement('button');
    pickIcon.className = 'model-tool';
    pickIcon.textContent = '图标';
    pickIcon.addEventListener('click', async () => {
      const res = await ipc.pickModelIcon();
      if (!res || !res.ok) return;
      const map = Object.assign({}, state.modelIcons);
      map[model.name] = res.path;
      state.modelIcons = map;
      await ipc.saveSettings({ modelIcons: map });
      iconPreview.src = modelIconSrc(model.name);
      showToast('图标已更新');
    });
    li.append(edit, rename, iconPreview, pickIcon);
    els.modelList.appendChild(li);
  }
}
