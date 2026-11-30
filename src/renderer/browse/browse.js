import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { pathKey, isDrive, folderDir, baseName, fileUrl } from '../core/format.js';
import { insertPromptText } from '../prompt/input.js';
import { showContextMenu } from '../ui/context-menu.js';
import { createChatTab, renderCurrentHistory, loadHistory } from '../workspace/sessions.js';
import { openFileTab } from '../files/tabs.js';
import { FAV_MIN_HEIGHT, FAV_MIN_LIST } from '../core/constants.js';

function collectExpandedPaths(nodes, out) {
  for (const node of nodes) {
    if (node.isFile) continue;
    if (node.expanded) out.add(pathKey(node.path));
    if (node.children) collectExpandedPaths(node.children, out);
  }
}

async function reloadTreeNodes(nodes, expanded) {
  for (const node of nodes) {
    if (node.isFile) continue;
    if (!expanded.has(pathKey(node.path))) {
      node.expanded = false;
      node.children = null;
      continue;
    }
    node.expanded = true;
    try {
      await loadChildren(node);
    } catch (err) {
      node.expanded = false;
      node.children = null;
      continue;
    }
    if (node.children) await reloadTreeNodes(node.children, expanded);
  }
}

export async function refreshAllPanels() {
  const browseExpanded = new Set();
  collectExpandedPaths(state.browseTree, browseExpanded);
  const favExpanded = new Set();
  collectExpandedPaths(state.favTree, favExpanded);
  await Promise.all([
    reloadTreeNodes(state.browseTree, browseExpanded),
    reloadTreeNodes(state.favTree, favExpanded),
    loadHistory()
  ]);
  renderBrowse();
  showToast('已刷新');
}


function browseNode(name, dirPath, isFile) {
  return { name, path: dirPath, children: null, expanded: false, isFile: !!isFile };
}

function findBrowseNode(nodes, dirPath) {
  const key = pathKey(dirPath);
  for (const node of nodes) {
    if (pathKey(node.path) === key) return node;
    if (node.children) {
      const hit = findBrowseNode(node.children, dirPath);
      if (hit) return hit;
    }
  }
  return null;
}

async function loadChildren(node) {
  const data = await ipc.listDir(node.path);
  node.children = data.dirs
    .map((d) => browseNode(d.name, d.path))
    .concat((data.files || []).map((f) => browseNode(f.name, f.path, true)));
}

async function toggleNodeRow(node, btn, li, depth) {
  let next = li.nextElementSibling;
  while (next && Number(next.dataset.depth) > depth) {
    const row = next;
    next = next.nextElementSibling;
    row.remove();
  }
  const arrow = btn.querySelector('.browse-arrow');
  if (node.expanded && !node.children) {
    try {
      await loadChildren(node);
    } catch (err) {
      node.expanded = false;
      arrow.textContent = '▸';
      showToast('目录读取失败: ' + err.message);
      return;
    }
    if (!node.expanded) return;
  }
  arrow.textContent = node.expanded ? '▾' : '▸';
  if (node.expanded && node.children) {
    const frag = document.createDocumentFragment();
    renderBrowseNodes(node.children, depth + 1, frag);
    li.after(frag);
  }
  markRowSelected(node, btn);
}

function markRowSelected(node, btn) {
  els.browseList.querySelectorAll('.browse-item.selected').forEach((el) => el.classList.remove('selected'));
  els.favList.querySelectorAll('.browse-item.selected').forEach((el) => el.classList.remove('selected'));
  btn.classList.add('selected');
  state.selectedPath = node.isFile ? node.path : '';
  if (!node.isFile) {
    state.browsePath = node.path;
    renderBrowsePath();
    renderCurrentHistory();
  }
}

let browseClickTimer = null;
let favDragKey = null;

function appendBrowseRow(node, depth, container) {
  const li = document.createElement('li');
  li.dataset.depth = depth;
  const btn = document.createElement(node.renaming ? 'div' : 'button');
  const selected = pathKey(node.path) === pathKey(state.selectedPath || state.browsePath);
  btn.className = 'browse-item' + (selected ? ' selected' : '');
  btn.style.paddingLeft = 4 + depth * 10 + 'px';
  btn.title = node.path;
  const arrow = document.createElement('span');
  arrow.className = 'browse-arrow';
  arrow.textContent = node.expanded ? '▾' : '▸';
  const icon = document.createElement('span');
  icon.className = 'browse-icon';
  if (node.isFile) {
    arrow.textContent = '';
    icon.textContent = '📄';
  } else if (isDrive(node.path)) {
    icon.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><rect x="1.5" y="4" width="13" height="8" rx="2"></rect><path d="M4.5 6.5h.01M6.5 6.5h5M4.5 9.5h7"></path></svg>';
  } else {
    icon.textContent = '📁';
  }
  const label = document.createElement('span');
  label.textContent = node.name;
  btn.append(arrow, icon, label);
  let renameInput = null;
  if (node.renaming) {
    renameInput = document.createElement('input');
    renameInput.className = 'browse-rename';
    renameInput.type = 'text';
    renameInput.spellcheck = false;
    renameInput.value = node.name;
    btn.replaceChild(renameInput, label);
    renameInput.addEventListener('click', (e) => e.stopPropagation());
    renameInput.addEventListener('contextmenu', (e) => e.stopPropagation());
    renameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitRenameNode(node, renameInput.value);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelRenameNode(node);
      }
    });
    renameInput.addEventListener('blur', () => {
      if (node.renaming) commitRenameNode(node, renameInput.value);
    });
  } else {
    btn.addEventListener('click', () => {
      clearTimeout(browseClickTimer);
      if (node.isFile) {
        markRowSelected(node, btn);
        browseClickTimer = setTimeout(() => insertPromptText(node.path), 220);
      } else {
        node.expanded = !node.expanded;
        toggleNodeRow(node, btn, li, depth);
      }
    });
    btn.addEventListener('dblclick', (e) => {
      e.preventDefault();
      clearTimeout(browseClickTimer);
      markRowSelected(node, btn);
      openBrowseNode(node);
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      markRowSelected(node, btn);
      const items = fileMenuItems(node);
      if (node.favRoot) {
        items.push({ sep: true });
        items.push({ label: '移除收藏', run: () => removeFavorite(node.path) });
      }
      showContextMenu(items, e.clientX, e.clientY);
    });
  }
  li.appendChild(btn);
  if (node.favRoot) {
    li.draggable = true;
    li.classList.add('fav-row');
    li.addEventListener('dragstart', (e) => {
      favDragKey = pathKey(node.path);
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', node.path);
    });
    li.addEventListener('dragend', () => {
      favDragKey = null;
      li.classList.remove('dragging');
      els.favList.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });
    li.addEventListener('dragover', (e) => {
      if (!favDragKey || favDragKey === pathKey(node.path)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      li.classList.add('drag-over');
    });
    li.addEventListener('dragleave', () => li.classList.remove('drag-over'));
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      li.classList.remove('drag-over');
      if (favDragKey) reorderFavorite(favDragKey, pathKey(node.path));
    });
  }
  (container || els.browseList).appendChild(li);
  if (renameInput) {
    renameInput.focus();
    const dot = node.isFile ? node.name.lastIndexOf('.') : -1;
    renameInput.setSelectionRange(0, dot > 0 ? dot : node.name.length);
  }
}

function renderBrowseNodes(nodes, depth, container) {
  for (const node of nodes) {
    appendBrowseRow(node, depth, container);
    if (node.expanded && node.children) renderBrowseNodes(node.children, depth + 1, container);
  }
}

function renderFavNodes(nodes, depth) {
  for (const node of nodes) {
    appendBrowseRow(node, depth, els.favList);
    if (node.expanded && node.children) renderFavNodes(node.children, depth + 1);
  }
}

function renderBrowsePath() {
  els.browsePath.innerHTML = '';
  els.browsePath.title = '单击编辑路径（Enter 确认，Esc 取消）';
  els.browsePath.onclick = () => {
    if (!state.browseEditing) startBrowseEdit();
  };
  if (state.browseEditing) {
    const input = document.createElement('input');
    input.className = 'crumb-input';
    input.type = 'text';
    input.spellcheck = false;
    input.value = state.browsePath || '';
    els.browsePath.appendChild(input);
    input.focus();
    input.select();
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const target = input.value.trim().replace(/^["']+|["']+$/g, '');
        state.browseEditing = false;
        renderBrowsePath();
        if (target) navigateBrowse(target);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        state.browseEditing = false;
        renderBrowsePath();
      }
    });
    input.addEventListener('blur', () => {
      if (!state.browseEditing) return;
      state.browseEditing = false;
      renderBrowsePath();
    });
    return;
  }
  if (!state.browsePath) {
    return;
  }
  const full = document.createElement('span');
  full.className = 'browse-full';
  full.textContent = state.browsePath;
  full.title = state.browsePath;
  els.browsePath.appendChild(full);
}

function startBrowseEdit() {
  state.browseEditing = true;
  renderBrowsePath();
}

async function navigateBrowse(dirPath) {
  const target = folderDir(dirPath);
  const parts = target.split(/[\\/]+/).filter(Boolean);
  let level = state.browseTree;
  let current = '';
  try {
    for (let i = 0; i < parts.length; i++) {
      current = i === 0 ? parts[0] + '\\' : current.replace(/\\+$/, '') + '\\' + parts[i];
      const key = pathKey(current);
      const node = level.find((n) => pathKey(n.path) === key);
      if (!node) {
        showToast('路径不存在或无法访问: ' + current);
        return;
      }
      node.expanded = true;
      if (!node.children) await loadChildren(node);
      level = node.children;
    }
  } catch (err) {
    showToast('目录读取失败: ' + err.message);
    return;
  }
  state.browsePath = target;
  state.selectedPath = '';
  renderBrowse();
  renderCurrentHistory();
}

function renderBrowse() {
  renderBrowsePath();
  els.browseList.innerHTML = '';
  renderBrowseNodes(state.browseTree, 0);
  renderFavorites();
}

export async function loadDrivesRoot() {
  try {
    const data = await ipc.listDir(state.cwd);
    state.browseTree = data.drives.map((d) => browseNode(d, d));
    state.browsePath = '';
    state.selectedPath = '';
    renderBrowse();
    renderCurrentHistory();
  } catch (err) {
    showToast('目录读取失败: ' + err.message);
  }
}

function syncFavTree() {
  const nodes = [];
  for (const dir of state.favorites) {
    const key = pathKey(dir);
    let node = state.favTree.find((n) => pathKey(n.path) === key);
    if (!node) node = browseNode(baseName(dir), dir);
    node.favRoot = true;
    nodes.push(node);
  }
  state.favTree = nodes;
}

export function renderFavorites() {
  els.favList.innerHTML = '';
  syncFavTree();
  if (!state.favTree.length) {
    const empty = document.createElement('li');
    empty.className = 'fav-empty';
    empty.textContent = '暂无收藏';
    els.favList.appendChild(empty);
    return;
  }
  renderFavNodes(state.favTree, 0);
}

function reorderFavorite(fromKey, toKey) {
  const from = state.favorites.findIndex((p) => pathKey(p) === fromKey);
  const to = state.favorites.findIndex((p) => pathKey(p) === toKey);
  if (from < 0 || to < 0 || from === to) return;
  const moved = state.favorites.splice(from, 1)[0];
  state.favorites.splice(to, 0, moved);
  persistFavorites();
  renderFavorites();
}

function persistFavorites() {
  ipc.saveSettings({ favorites: state.favorites });
}

function addFavoriteDir(dir) {
  if (!dir) {
    showToast('请先选择文件夹');
    return;
  }
  if (state.favorites.some((p) => pathKey(p) === pathKey(dir))) {
    showToast('已在收藏夹中');
    return;
  }
  state.favorites.push(dir);
  persistFavorites();
  renderFavorites();
  showToast('已加入收藏夹');
}

function removeFavorite(dir) {
  state.favorites = state.favorites.filter((p) => pathKey(p) !== pathKey(dir));
  persistFavorites();
  renderFavorites();
}

let favRatio = 0.2;

function favoritesPairHeight() {
  return els.favorites.offsetHeight + els.browseList.offsetHeight;
}

function setFavoritesHeight(height, animate) {
  if (!animate) els.favorites.classList.add('no-anim');
  els.favorites.style.height = Math.round(height) + 'px';
  if (!animate) {
    void els.favorites.offsetHeight;
    els.favorites.classList.remove('no-anim');
  }
}

export function getFavoritesRatio() {
  return favRatio;
}

export function assignFavoritesRatio(ratio) {
  favRatio = ratio;
}

export function applyFavoritesRatio(animate) {
  const pair = favoritesPairHeight();
  if (pair <= FAV_MIN_HEIGHT + FAV_MIN_LIST) return;
  const max = pair - FAV_MIN_LIST;
  setFavoritesHeight(Math.min(max, Math.max(FAV_MIN_HEIGHT, pair * favRatio)), animate);
}

function setFavoritesRatio(ratio) {
  const next = Math.min(0.92, Math.max(0.08, ratio));
  if (Math.abs(next - favRatio) < 0.001) return;
  favRatio = next;
  applyFavoritesRatio(true);
  ipc.saveSettings({ favRatio: favRatio });
}

export function initFavoritesRatio(settings) {
  const saved = Number(settings.favRatio);
  favRatio = Number.isFinite(saved) && saved > 0 && saved < 1 ? saved : 0.2;
  applyFavoritesRatio(false);
}

els.favorites.addEventListener('click', () => setFavoritesRatio(0.8));
els.browseList.addEventListener('click', () => setFavoritesRatio(0.2));

(function bindFavoritesResize() {
  const handle = els.resizerFavorites;
  let dragging = false;
  let startY = 0;
  let baseHeight = 0;
  let pair = 0;
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    startY = e.clientY;
    baseHeight = els.favorites.offsetHeight;
    pair = favoritesPairHeight();
    els.favorites.classList.add('no-anim');
    document.body.classList.add('resizing');
    document.body.style.cursor = 'row-resize';
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const max = Math.max(FAV_MIN_HEIGHT, pair - FAV_MIN_LIST);
    const height = Math.min(max, Math.max(FAV_MIN_HEIGHT, baseHeight + e.clientY - startY));
    els.favorites.style.height = Math.round(height) + 'px';
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    els.favorites.classList.remove('no-anim');
    document.body.classList.remove('resizing');
    document.body.style.cursor = '';
    const total = favoritesPairHeight();
    if (total > 0) {
      favRatio = Math.min(0.92, Math.max(0.08, els.favorites.offsetHeight / total));
      ipc.saveSettings({ favRatio: favRatio });
    }
  });
})();

function folderMenuItems(node) {
  const target = folderDir(node.path);
  const items = [
    { label: 'Claude CLI', run: () => openClaudeWt(target, false) },
    { label: '管理员身份打开', run: () => openClaudeWt(target, true) },
    { label: '发送路径', run: () => insertPromptText(target) },
    { sep: true },
    { label: '文件管理器打开', run: () => openWith(target, 'explorer') },
    { label: 'VScode打开', run: () => openWith(target, 'vscode') },
    { label: 'IDEA打开', run: () => openWith(target, 'idea') },
    { sep: true },
    { label: '新建文件夹', run: () => createChildNode(node, false) }
  ];
  if (!isDrive(target)) {
    items.push({ label: '添加到收藏夹', run: () => addFavoriteDir(target) });
    items.push({ label: '重命名', run: () => startRenameNode(node) });
    items.push({ label: '删除', run: () => deleteNode(node) });
  }
  return items;
}

function fileMenuItems(node) {
  if (!node.isFile) return folderMenuItems(node);
  const target = node.path;
  return [
    { label: 'txt打开', run: () => openWith(target, 'notepad') },
    { label: 'Typora打开', run: () => openWith(target, 'typora') },
    { label: 'VScode打开', run: () => openWith(target, 'vscode') },
    { label: 'IDEA打开', run: () => openWith(target, 'idea') },
    { label: '文件管理器打开', run: () => openWith(target, 'explorer') },
    { sep: true },
    { label: '新建文件', run: () => createFileNear(node) },
    { label: '重命名', run: () => startRenameNode(node) },
    { label: '删除', run: () => deleteNode(node) }
  ];
}

async function openClaudeWt(dir, admin) {
  const res = await ipc.openClaudeWt(dir, admin);
  if (!res || !res.ok) showToast((admin ? '管理员身份打开失败: ' : '打开 Claude CLI 失败: ') + ((res && res.error) || '未知错误'));
}

function openBrowseNode(node) {
  if (!node.isFile) {
    createChatTab(folderDir(node.path));
    return;
  }
  if (/\.(md|markdown|mdown)$/i.test(node.path) || /\.(png|jpe?g|gif|bmp|webp|svg|ico)$/i.test(node.path)) {
    openFileTab(node.path);
    return;
  }
  openWith(node.path, 'default');
}

async function createChildNode(node, isFile) {
  try {
    if (!node.expanded) node.expanded = true;
    if (!node.children) await loadChildren(node);
    const child = browseNode(isFile ? '新建文件.txt' : '新建文件夹', '', isFile);
    child.renaming = true;
    child.isNew = true;
    child.parentDir = node.path;
    node.children.unshift(child);
    state.browsePath = node.path;
    state.selectedPath = '';
    renderBrowse();
  } catch (err) {
    showToast('目录读取失败: ' + err.message);
  }
}

function createFileNear(node) {
  const parent = findBrowseNode(state.browseTree, parentDirOf(node.path));
  if (!parent) {
    showToast('未找到所在文件夹');
    return;
  }
  createChildNode(parent, true);
}

function removeBrowseNode(node) {
  const strip = (list) => {
    const index = list.indexOf(node);
    if (index >= 0) {
      list.splice(index, 1);
      return true;
    }
    for (const item of list) {
      if (item.children && strip(item.children)) return true;
    }
    return false;
  };
  strip(state.browseTree);
}

function cancelRenameNode(node) {
  node.renaming = false;
  if (node.isNew) removeBrowseNode(node);
  renderBrowse();
}

export async function openWith(target, app) {
  const res = await ipc.openWith(target, app);
  if (!res || !res.ok) showToast('打开失败: ' + ((res && res.error) || '未知错误'));
}

let imgPreviewEl = null;
export function showImagePreview(file) {
  if (!imgPreviewEl) {
    imgPreviewEl = document.createElement('div');
    imgPreviewEl.id = 'img-preview';
    imgPreviewEl.className = 'hidden';
    imgPreviewEl.tabIndex = -1;
    const img = document.createElement('img');
    const cap = document.createElement('div');
    cap.className = 'img-preview-path';
    imgPreviewEl.append(img, cap);
    imgPreviewEl.addEventListener('click', hideImagePreview);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !imgPreviewEl.classList.contains('hidden')) {
        e.preventDefault();
        hideImagePreview();
      }
    }, true);
    document.body.appendChild(imgPreviewEl);
  }
  imgPreviewEl.querySelector('img').src = fileUrl(file);
  imgPreviewEl.querySelector('.img-preview-path').textContent = file;
  imgPreviewEl.classList.remove('hidden');
  imgPreviewEl.focus();
}
function hideImagePreview() {
  if (!imgPreviewEl) return;
  imgPreviewEl.classList.add('hidden');
  els.prompt.focus();
}

function parentDirOf(p) {
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] + '\\';
  return parts.slice(0, -1).join('\\');
}

function startRenameNode(node) {
  node.renaming = true;
  renderBrowse();
}

async function commitRenameNode(node, value) {
  const name = String(value || '').trim();
  if (node.isNew) {
    node.renaming = false;
    if (!name) {
      removeBrowseNode(node);
      renderBrowse();
      return;
    }
    const res = node.isFile ? await ipc.createFile(node.parentDir, name) : await ipc.createDir(node.parentDir, name);
    if (!res || !res.ok) {
      showToast('新建失败: ' + ((res && res.error) || '未知错误'));
      removeBrowseNode(node);
      renderBrowse();
      return;
    }
    node.isNew = false;
    node.path = res.path;
    node.name = res.name || baseName(res.path);
    renderBrowse();
    showToast(node.isFile ? '已新建文件' : '已新建文件夹');
    return;
  }
  node.renaming = false;
  if (!name || name === node.name) {
    renderBrowse();
    return;
  }
  const res = await ipc.renameFile(node.path, name);
  if (!res || !res.ok) {
    showToast('重命名失败: ' + ((res && res.error) || '未知错误'));
    renderBrowse();
    return;
  }
  const oldPath = node.path;
  if (node.favRoot) {
    state.favorites = state.favorites.map((p) => (pathKey(p) === pathKey(oldPath) ? res.path : p));
    persistFavorites();
  }
  node.path = res.path;
  node.name = baseName(res.path);
  node.children = null;
  if (pathKey(state.browsePath) === pathKey(oldPath)) state.browsePath = res.path;
  if (pathKey(state.selectedPath) === pathKey(oldPath)) state.selectedPath = res.path;
  if (node.expanded) {
    try {
      await loadChildren(node);
    } catch (err) {}
  }
  renderBrowse();
  renderCurrentHistory();
  showToast('已重命名');
}

async function deleteNode(node) {
  const kind = node.isFile ? '文件' : '文件夹';
  if (!window.confirm('确定删除' + kind + '「' + node.name + '」？将移入回收站。')) return;
  const res = await ipc.deleteFile(node.path);
  if (!res || !res.ok) {
    showToast('删除失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  const parentPath = parentDirOf(node.path);
  if (node.favRoot) {
    state.favorites = state.favorites.filter((p) => pathKey(p) !== pathKey(node.path));
    persistFavorites();
  }
  const parentNode = findBrowseNode(state.browseTree, parentPath);
  if (parentNode) parentNode.children = null;
  const favParent = findBrowseNode(state.favTree, parentPath);
  if (favParent) {
    favParent.children = null;
    if (favParent.expanded) {
      try {
        await loadChildren(favParent);
      } catch (err) {}
    }
  }
  await navigateBrowse(parentPath);
  showToast('已移入回收站');
}

async function refreshBrowseDir(dir) {
  const node = findBrowseNode(state.browseTree, dir);
  if (!node) return;
  node.expanded = true;
  await loadChildren(node);
  renderBrowse();
}
