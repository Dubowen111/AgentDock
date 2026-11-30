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

export function switchSettingsTab(tab) {
  for (const btn of els.settingsTabs.querySelectorAll('.settings-tab')) {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  }
  document.getElementById('settings-model').classList.toggle('hidden', tab !== 'model');
  document.getElementById('settings-quick').classList.toggle('hidden', tab !== 'quick');
  els.settingsPerf.classList.toggle('hidden', tab !== 'perf');
  els.settingsAppearance.classList.toggle('hidden', tab !== 'appearance');
  els.settingsPath.classList.toggle('hidden', tab !== 'path');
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
  if (tab === 'log') refreshLogPanel();
}

export function showSettings() {
  els.settingsModal.classList.remove('hidden');
  switchSettingsTab('model');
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
  els.modelChip.title = active ? '当前模型：' + active.name + '（点击切换）' : '未找到模型设置文件';
  const emptyIcon = modelIconSrc(state.activeModelName);
  for (const t of state.tabs) {
    if (t.kind !== 'chat') continue;
    const img = t.log.querySelector('.chat-empty img');
    if (img) img.src = emptyIcon;
  }
  refreshModelDefaults();
}

async function refreshModelDefaults() {
  const d = await ipc.modelDefaults();
  if (!d) return;
  els.defaultModelSelect.innerHTML = '';
  if (!d.subagentModel || !d.options.includes(d.subagentModel)) {
    els.defaultModelSelect.appendChild(new Option(d.subagentModel || '默认模型', d.subagentModel || ''));
  }
  for (const name of d.options) els.defaultModelSelect.appendChild(new Option(name, name));
  els.defaultModelSelect.value = d.subagentModel;
  els.defaultModelLabel.textContent = d.subagentModel ? d.subagentModel.replace(/^deepseek-/i, '') : '默认模型';
  els.effortSelect.innerHTML = '';
  els.effortSelect.appendChild(new Option('默认', ''));
  els.effortSelect.appendChild(new Option('低', 'low'));
  els.effortSelect.appendChild(new Option('中', 'medium'));
  els.effortSelect.appendChild(new Option('高', 'high'));
  els.effortSelect.appendChild(new Option('超高', 'xhigh'));
  els.effortSelect.appendChild(new Option('最高', 'max'));
  if (d.effort && !['low', 'medium', 'high', 'xhigh', 'max'].includes(d.effort)) {
    els.effortSelect.appendChild(new Option(d.effort, d.effort));
  }
  els.effortSelect.value = d.effort;
}

async function saveModelDefaults(patch) {
  const res = await ipc.setModelDefaults(patch);
  if (!res || !res.ok) showToast('保存失败: ' + ((res && res.error) || '未知错误'));
  refreshModelDefaults();
}

els.defaultModelSelect.addEventListener('change', () => saveModelDefaults({ subagentModel: els.defaultModelSelect.value }));
els.effortSelect.addEventListener('change', () => saveModelDefaults({ effort: els.effortSelect.value }));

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
  loadModels();
}

export function showModelMenu() {
  if (!els.ctxMenu.classList.contains('hidden')) {
    hideContextMenu();
    return;
  }
  ipc.listModels().then((data) => {
    if (!data.models.length) {
      showToast('未找到模型设置文件');
      return;
    }
    const items = data.models.map((m) => ({
      label: m.name,
      active: m.active,
      run: () => applyModelFile(m)
    }));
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
      run: () => insertText('/' + s.name + ' ')
    }));
    const rect = els.skillBtn.getBoundingClientRect();
    showContextMenu(items, rect.left, rect.top - 4, true, state.uiSizes.skillMenuWidth, state.uiSizes.skillMenuHeight, 'skill-menu');
  });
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
