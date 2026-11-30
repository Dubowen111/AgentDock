import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { renderQuickbar, renderQuickFolderMenu } from './quickbar.js';

export function renderQuickEditor(list) {
  els.quickRows.innerHTML = '';
  for (const item of list) {
    const row = document.createElement('div');
    row.className = 'quick-row';
    row.dataset.folder = item.folder ? '1' : '';
    const label = document.createElement('input');
    label.type = 'text';
    label.value = item.label || '';
    label.placeholder = '中文说明';
    const command = document.createElement('input');
    command.type = 'text';
    command.value = item.command || '';
    command.placeholder = '指令（如 /clear）';
    const del = document.createElement('button');
    del.className = 'quick-del';
    del.textContent = '删除';
    del.addEventListener('click', () => row.remove());
    row.append(label, command, del);
    els.quickRows.appendChild(row);
  }
}

export function collectQuickRows() {
  const list = [];
  for (const row of els.quickRows.querySelectorAll('.quick-row')) {
    const inputs = row.querySelectorAll('input');
    list.push({ label: inputs[0].value, command: inputs[1].value, folder: row.dataset.folder === '1' });
  }
  return list;
}

export function applyQuickFolderName() {
  const name = els.quickFolderName.value.trim() || '快捷指令夹';
  state.quickFolderName = name;
  els.quickFolderName.value = name;
  renderQuickbar(state.quick || []);
  if (!els.quickFolderMenu.classList.contains('hidden')) renderQuickFolderMenu();
  ipc.saveSettings({ quickFolderName: name });
}

export async function saveQuickEditor() {
  applyQuickFolderName();
  const saved = await ipc.saveQuickCommands(collectQuickRows());
  state.quick = saved;
  renderQuickbar(saved);
  renderQuickEditor(saved);
  showToast('快捷指令已保存');
}
