import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { insertText } from '../prompt/input.js';

let quickDrag = null;

export function resetQuickDrag() {
  quickDrag = null;
  clearQuickDropMarks();
}

function clearQuickDropMarks() {
  document.querySelectorAll('.drag-before, .drag-after, .drop-hot').forEach((el) => {
    el.classList.remove('drag-before', 'drag-after', 'drop-hot');
  });
}

async function persistQuickOrder() {
  const saved = await ipc.saveQuickCommands(state.quick);
  state.quick = saved;
  renderQuickbar(saved);
  if (!els.quickFolderMenu.classList.contains('hidden')) renderQuickFolderMenu();
  return saved;
}

async function dropQuickOnTop(targetIndex, after) {
  if (!quickDrag) return;
  const from = quickDrag.from;
  if (from === targetIndex && !state.quick[from].folder) {
    quickDrag = null;
    return;
  }
  const item = state.quick.splice(from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = false;
  const t = targetIndex > from ? targetIndex - 1 : targetIndex;
  state.quick.splice(t + (after ? 1 : 0), 0, item);
  hideQuickFolder();
  await persistQuickOrder();
}

export async function dropQuickToTopEnd() {
  if (!quickDrag) return;
  const item = state.quick.splice(quickDrag.from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = false;
  state.quick.push(item);
  hideQuickFolder();
  await persistQuickOrder();
}

async function dropQuickIntoFolder() {
  if (!quickDrag) return;
  const item = state.quick.splice(quickDrag.from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = true;
  let idx = state.quick.length;
  for (let i = state.quick.length - 1; i >= 0; i--) {
    if (state.quick[i].folder) {
      idx = i + 1;
      break;
    }
  }
  state.quick.splice(idx, 0, item);
  hideQuickFolder();
  await persistQuickOrder();
}

async function dropQuickInFolder(targetIndex, after) {
  if (!quickDrag) return;
  const from = quickDrag.from;
  if (from === targetIndex) {
    quickDrag = null;
    return;
  }
  const item = state.quick.splice(from, 1)[0];
  quickDrag = null;
  if (!item) return;
  item.folder = true;
  const t = targetIndex > from ? targetIndex - 1 : targetIndex;
  state.quick.splice(t + (after ? 1 : 0), 0, item);
  await persistQuickOrder();
}

export function hideQuickFolder() {
  els.quickFolderMenu.classList.add('hidden');
}

export function renderQuickFolderMenu() {
  const menu = els.quickFolderMenu;
  menu.innerHTML = '';
  const items = [];
  state.quick.forEach((item, index) => {
    if (item && item.command && item.folder) items.push({ item, index });
  });
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'quick-folder-empty';
    empty.textContent = '把快捷指令拖到这里';
    menu.appendChild(empty);
    return;
  }
  for (const entry of items) {
    const btn = document.createElement('button');
    btn.className = 'quick-folder-item';
    btn.textContent = entry.item.label || entry.item.command;
    btn.title = entry.item.command;
    btn.draggable = true;
    btn.addEventListener('click', () => {
      hideQuickFolder();
      insertText(entry.item.command);
    });
    btn.addEventListener('dragstart', (e) => {
      quickDrag = { from: entry.index };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', entry.item.label || entry.item.command);
    });
    btn.addEventListener('dragend', resetQuickDrag);
    btn.addEventListener('dragover', (e) => {
      if (!quickDrag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = btn.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      btn.classList.toggle('drag-before', !after);
      btn.classList.toggle('drag-after', after);
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drag-before', 'drag-after'));
    btn.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = btn.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      clearQuickDropMarks();
      dropQuickInFolder(entry.index, after);
    });
    menu.appendChild(btn);
  }
}

function toggleQuickFolder() {
  if (!els.quickFolderMenu.classList.contains('hidden')) {
    hideQuickFolder();
    return;
  }
  renderQuickFolderMenu();
  els.quickFolderMenu.classList.remove('hidden');
  const btn = els.quickbar.querySelector('#quick-folder');
  const b = btn.getBoundingClientRect();
  const m = els.quickFolderMenu.getBoundingClientRect();
  const left = Math.max(4, Math.min(b.left, window.innerWidth - m.width - 4));
  let top = b.top - m.height - 6;
  if (top < 4) top = Math.max(4, Math.min(b.bottom + 6, window.innerHeight - m.height - 4));
  els.quickFolderMenu.style.left = left + 'px';
  els.quickFolderMenu.style.top = top + 'px';
}

export function renderQuickbar(list) {
  els.quickbar.innerHTML = '';
  const folder = document.createElement('button');
  folder.id = 'quick-folder';
  folder.className = 'quick quick-folder';
  folder.draggable = false;
  folder.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M1.5 4.5h4.2l1.2 1.5h7.6v7H1.5z"></path></svg>';
  const folderName = document.createElement('span');
  folderName.textContent = state.quickFolderName || '快捷指令夹';
  folder.appendChild(folderName);
  folder.addEventListener('click', () => toggleQuickFolder());
  folder.addEventListener('dragover', (e) => {
    if (!quickDrag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    folder.classList.add('drop-hot');
  });
  folder.addEventListener('dragleave', () => folder.classList.remove('drop-hot'));
  folder.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    folder.classList.remove('drop-hot');
    dropQuickIntoFolder();
  });
  els.quickbar.appendChild(folder);
  list.forEach((item, index) => {
    if (!item || !item.command || item.folder) return;
    const btn = document.createElement('button');
    btn.className = 'quick';
    btn.textContent = item.label || item.command;
    btn.title = item.command;
    btn.draggable = true;
    btn.addEventListener('click', () => insertText(item.command));
    btn.addEventListener('dragstart', (e) => {
      quickDrag = { from: index };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', item.label || item.command);
    });
    btn.addEventListener('dragend', resetQuickDrag);
    btn.addEventListener('dragover', (e) => {
      if (!quickDrag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = btn.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      btn.classList.toggle('drag-before', !after);
      btn.classList.toggle('drag-after', after);
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drag-before', 'drag-after'));
    btn.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = btn.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      clearQuickDropMarks();
      dropQuickOnTop(index, after);
    });
    els.quickbar.appendChild(btn);
  });
  const count = list.filter((item) => item && item.folder).length;
  const name = state.quickFolderName || '快捷指令夹';
  folder.title = count ? name + '（' + count + ' 项）：把快捷指令拖到这里' : name + '：把快捷指令拖到这里';
}

export async function loadQuickCommands() {
  const list = await ipc.quickCommands();
  state.quick = list;
  renderQuickbar(list);
}

els.quickbar.addEventListener('dragover', (e) => {
  if (!quickDrag || e.target !== els.quickbar) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  els.quickbar.classList.add('drop-hot');
});
els.quickbar.addEventListener('dragleave', (e) => {
  if (e.target === els.quickbar) els.quickbar.classList.remove('drop-hot');
});
els.quickbar.addEventListener('drop', (e) => {
  if (!quickDrag || e.target !== els.quickbar) return;
  e.preventDefault();
  els.quickbar.classList.remove('drop-hot');
  dropQuickToTopEnd();
});
