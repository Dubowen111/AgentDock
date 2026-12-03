import { ipc } from './core/ipc.js';
import { els } from './core/els.js';
import { state } from './core/state.js';
import { showToast } from './core/feedback.js';
import { mergeRanges, mergeUiSizes } from './core/format.js';
import { activeTab, createChatTab, updateWelcomeVisibility, renderCurrentHistory, renderGlobalHistory, loadHistory } from './workspace/sessions.js';
import { openPeek, closePeek, schedulePeekClose, cancelPeekClose } from './workspace/peek.js';
import { buildWelcomePage, fitPoemCard, rotatePoem, applyPoemFonts, initPoemFontSelects, bindPoemFontSelect } from './workspace/welcome.js';
import { getPromptText, setPromptText } from './prompt/input.js';
import { handlePaste, handleDrop } from './prompt/attach.js';
import { sendPrompt, sendChatText } from './chat/send.js';
import { resetQuickDrag, hideQuickFolder, renderQuickbar, loadQuickCommands } from './quick/quickbar.js';
import { collectQuickRows, renderQuickEditor, applyQuickFolderName, saveQuickEditor } from './quick/editor.js';
import { hideContextMenu } from './ui/context-menu.js';
import { openFileTab, setMdOutlineWidth } from './files/tabs.js';
import { refreshAllPanels, initFavoritesRatio, loadDrivesRoot, showImagePreview, openWith, renderFavorites } from './browse/browse.js';
import { normalizeTheme, normalizePoemFonts, filterAppearance, switchAppearanceScheme, saveAppearanceScheme, deleteAppearanceScheme, exportAppearanceScheme, importAppearanceScheme, onAppearanceImportFile, resetAppearance, saveAppearance } from './ui/appearance.js';
import { showSettings, hideSettings, switchSettingsTab, showModelMenu, showSkillMenu, refreshModelChip, loadModels } from './ui/settings.js';
import { initLayout, applyUiSizes, applyFontScale } from './ui/layout.js';
import { handleCmdHintKey, hideCmdHint, refreshCmdHint } from './ui/cmd-hint.js';
import { initDiagnostics } from './core/diag/hooks.js';
import './chat/stream.js';

function applyCompact() {
  document.body.classList.toggle('collapsed', state.collapsed);
  els.collapseBtn.title = state.collapsed
    ? '展开窗口'
    : '收纳到屏幕' + (state.compactSide === 'left' ? '左侧' : '右侧');
  els.collapseBtn.setAttribute('aria-label', els.collapseBtn.title);
  els.collapseBtn.classList.toggle('side-left', state.compactSide === 'left' && !state.collapsed);
}

function applyMaximized(maximized) {
  document.body.classList.toggle('maximized', !!maximized);
  els.winMax.title = maximized ? '还原' : '全屏';
  els.winMax.setAttribute('aria-label', els.winMax.title);
}

els.newTab.addEventListener('click', () => {
  const tab = activeTab();
  createChatTab(tab ? tab.cwd : state.browsePath || state.cwd);
});
els.winMin.addEventListener('click', () => ipc.windowMinimize());
els.winMax.addEventListener('click', async () => {
  applyMaximized(await ipc.windowToggleMax());
});
els.winClose.addEventListener('click', () => ipc.windowClose());
ipc.onMaximized(applyMaximized);
els.titlebar.addEventListener('dblclick', (e) => {
  if (e.target.closest('button')) return;
  els.winMax.click();
});
els.refresh.addEventListener('click', () => {
  refreshAllPanels();
  rotatePoem();
});
els.globalSearch.addEventListener('input', renderGlobalHistory);
els.currentSearch.addEventListener('input', renderCurrentHistory);
for (const input of [els.globalSearch, els.currentSearch]) {
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (input.value) {
      input.value = '';
      input.dispatchEvent(new Event('input'));
    } else {
      input.blur();
    }
  });
}
els.send.addEventListener('click', sendPrompt);
els.clearBtn.addEventListener('click', () => {
  setPromptText('');
  els.prompt.focus();
});
els.settingsBtn.addEventListener('click', showSettings);
els.skillBtn.addEventListener('click', showSkillMenu);
els.modelChip.addEventListener('click', showModelMenu);
els.modelAdd.addEventListener('click', async () => {
  const name = els.modelAddName.value.trim();
  if (!name) {
    els.modelAddName.focus();
    showToast('请输入模型显示名称');
    return;
  }
  const res = await ipc.createModel(name);
  if (!res || !res.ok) {
    showToast('新建失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  state.modelNames[res.file] = res.name;
  els.modelAddName.value = '';
  showToast('已新建 ' + res.name + '，请在 VS Code 中完成配置');
  loadModels();
  refreshModelChip();
  const opened = await ipc.editModel(res.file);
  if (!opened || !opened.ok) showToast('打开 VS Code 失败: ' + ((opened && opened.error) || '未知错误'));
});
els.settingsClose.addEventListener('click', hideSettings);
els.settingsModal.addEventListener('click', (e) => {
  if (e.target === els.settingsModal) hideSettings();
});
els.settingsTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.settings-tab');
  if (btn) switchSettingsTab(btn.dataset.tab);
});
els.appearanceSearch.addEventListener('input', filterAppearance);
els.appearanceScheme.addEventListener('change', switchAppearanceScheme);
els.appearanceSchemeSave.addEventListener('click', saveAppearanceScheme);
els.appearanceSchemeDel.addEventListener('click', deleteAppearanceScheme);
els.appearanceExport.addEventListener('click', exportAppearanceScheme);
els.appearanceImport.addEventListener('click', importAppearanceScheme);
els.appearanceImportFile.addEventListener('change', onAppearanceImportFile);
els.appearanceReset.addEventListener('click', resetAppearance);
els.appearanceSave.addEventListener('click', saveAppearance);
els.quickAdd.addEventListener('click', async () => {
  const label = els.quickLabel.value.trim();
  const command = els.quickCommand.value.trim();
  if (!command) {
    els.quickCommand.focus();
    showToast('请输入指令内容');
    return;
  }
  const list = collectQuickRows();
  list.push({ label, command });
  const saved = await ipc.saveQuickCommands(list);
  state.quick = saved;
  renderQuickbar(saved);
  renderQuickEditor(saved);
  els.quickLabel.value = '';
  els.quickCommand.value = '';
  els.quickCommand.focus();
  showToast('快捷指令已添加');
});
els.quickFolderName.addEventListener('change', applyQuickFolderName);
els.quickSave.addEventListener('click', saveQuickEditor);
els.collapseBtn.addEventListener('click', async () => {
  if (state.collapsed) await closePeek();
  state.collapsed = !state.collapsed;
  applyCompact();
  await ipc.setCompact(state.collapsed ? state.compactSide : '');
});
els.perfSave.addEventListener('click', async () => {
  const enabled = els.lowMemory.checked;
  state.lowMemory = enabled;
  await ipc.saveSettings({ lowMemory: enabled });
  showToast(enabled ? '已开启低内存模式，重启应用后生效' : '已关闭低内存模式，重启应用后生效');
});
els.shotDirPick.addEventListener('click', async () => {
  const dir = await ipc.pickDir();
  if (dir) els.shotDir.value = dir;
});
els.shotDirSave.addEventListener('click', async () => {
  state.shotDir = els.shotDir.value.trim();
  await ipc.saveSettings({ shotDir: state.shotDir });
  showToast('截图存放路径已保存');
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Delete' && e.key !== 'Backspace') return;
  const t = activeTab();
  const v = t && t.anno;
  if (!v || v.tool !== 'select' || v.selected == null || !v.ops[v.selected]) return;
  if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) return;
  e.preventDefault();
  v.ops.splice(v.selected, 1);
  v.selected = null;
  v.dirty = true;
  v.redraw();
});
ipc.onNotice(showToast);
document.addEventListener('click', (e) => {
  if (els.ctxMenu.contains(e.target) || e.target.closest('#skill-btn') || e.target.closest('#model-chip')) return;
  hideContextMenu();
}, true);
els.tabs.addEventListener('mouseover', (e) => {
  if (!state.collapsed) return;
  const btn = e.target.closest('.tab');
  const tab = btn ? state.tabs.find((t) => t.el === btn) : null;
  if (tab) openPeek(tab);
});
els.tabs.addEventListener('mouseleave', () => {
  if (state.collapsed && state.peek.open) schedulePeekClose();
});
ipc.onPeekHover((inside) => {
  if (!state.peek.open) return;
  if (inside) cancelPeekClose();
  else schedulePeekClose();
});
ipc.onPeekClosed(() => {
  cancelPeekClose();
  state.peek.open = false;
  state.peek.tab = null;
});
ipc.onPeekSubmit((text) => {
  if (!state.collapsed || !state.peek.tab) return;
  sendChatText(state.peek.tab, text);
});
document.addEventListener('contextmenu', (e) => {
  if (!els.ctxMenu.contains(e.target)) hideContextMenu();
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hideContextMenu();
    hideQuickFolder();
  }
});
window.addEventListener('blur', () => {
  hideContextMenu();
  hideQuickFolder();
});
document.addEventListener('dragend', resetQuickDrag);
document.addEventListener('click', (e) => {
  if (e.target.closest('#quick-folder') || els.quickFolderMenu.contains(e.target)) return;
  hideQuickFolder();
}, true);

els.prompt.addEventListener('keydown', (e) => {
  if (handleCmdHintKey(e)) return;
  if (e.key === 'Escape' && !getPromptText().trim()) {
    const tab = activeTab();
    if (tab && tab.kind === 'chat' && tab.busy) {
      e.preventDefault();
      tab.interrupting = true;
      ipc.chatInterrupt(tab.clientId);
    }
  }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    sendPrompt();
  }
});

els.prompt.addEventListener('paste', handlePaste);
let promptThumbTimer = null;
els.prompt.addEventListener('click', async (e) => {
  const thumb = e.target && e.target.closest ? e.target.closest('.prompt-thumb') : null;
  if (thumb && thumb.dataset.path) {
    clearTimeout(promptThumbTimer);
    const file = thumb.dataset.path;
    promptThumbTimer = setTimeout(() => showImagePreview(file), 230);
    return;
  }
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
  let node = sel.anchorNode;
  let off = sel.anchorOffset;
  if (!node || !els.prompt.contains(node)) return;
  if (node.nodeType === 1) {
    const child = node.childNodes[Math.max(0, off - 1)];
    if (child && child.nodeType === 3) {
      node = child;
      off = child.nodeValue.length;
    }
  }
  if (node.nodeType !== 3) return;
  const text = node.nodeValue || '';
  let token = '';
  const quoted = [...text.matchAll(/"([^"]+)"/g)].find((m) => off > m.index && off <= m.index + m[0].length);
  if (quoted) token = quoted[1];
  else {
    let s = off;
    let t = off;
    while (s > 0 && !/[\s"]/.test(text[s - 1])) s--;
    while (t < text.length && !/[\s"]/.test(text[t])) t++;
    token = text.slice(s, t);
  }
  if (!token || !/[\\/]/.test(token)) return;
  const info = await ipc.probePath(token);
  if (!info || !info.exists) return;
  if (info.isImage) showImagePreview(token);
  else openWith(token, 'explorer');
});
els.prompt.addEventListener('dblclick', (e) => {
  const thumb = e.target && e.target.closest ? e.target.closest('.prompt-thumb') : null;
  if (!thumb || !thumb.dataset.path) return;
  clearTimeout(promptThumbTimer);
  openFileTab(thumb.dataset.path);
});
els.prompt.addEventListener('input', () => {
  const txt = getPromptText();
  if (!txt.trim() && !els.prompt.querySelector('.prompt-thumb') && els.prompt.innerHTML) els.prompt.innerHTML = '';
});

els.prompt.addEventListener('input', refreshCmdHint);

document.addEventListener('mousedown', (e) => {
  if (!els.cmdHint.classList.contains('hidden') && !els.cmdHint.contains(e.target) && e.target !== els.prompt) hideCmdHint();
});
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('dragging');
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('dragging');
});
document.addEventListener('drop', handleDrop);
document.addEventListener('keydown', (e) => {
  if (e.target && e.target.closest && e.target.closest('.file-pane')) return;
  if (e.ctrlKey && e.key === 'Enter' && document.activeElement !== els.prompt) {
    e.preventDefault();
    sendPrompt();
  }
});

(async function init() {
  const settings = await ipc.loadSettings();
  initDiagnostics(settings);
  state.ranges = mergeRanges(settings.layoutRanges);
  state.uiSizes = mergeUiSizes(settings.uiSizes);
  applyUiSizes(state.uiSizes);
  applyFontScale(Number(settings.fontScale) || 100);
  state.theme = normalizeTheme(settings.theme);
  const legacySizes = settings.uiSizes && typeof settings.uiSizes === 'object' ? settings.uiSizes : {};
  for (const [id, value] of [
    ['--poem-tag-size', legacySizes.poemTagSize],
    ['--poem-tag-x', legacySizes.poemTagX],
    ['--poem-quote-size', legacySizes.poemQuoteSize],
    ['--poem-quote-x', legacySizes.poemQuoteX],
    ['--poem-title-size', legacySizes.poemTitleSize],
    ['--poem-title-x', legacySizes.poemTitleX],
    ['--poem-y', legacySizes.poemY]
  ]) {
    if (!state.theme.tokens[id] && Number.isFinite(Number(value)) && value !== null && value !== '') {
      state.theme.tokens[id] = Math.round(Number(value)) + 'px';
    }
  }
  const legacyGradient = settings.bgGradient && typeof settings.bgGradient === 'object' ? settings.bgGradient : {};
  let gradientMigrated = false;
  for (const [id, key, unit] of [
    ['--bg-from', 'from', ''],
    ['--bg-mid', 'mid', ''],
    ['--bg-to', 'to', ''],
    ['--bg-angle', 'angle', 'deg'],
    ['--titlebar-bg', 'titlebar', ''],
    ['--head-bg', 'head', '']
  ]) {
    const value = legacyGradient[key];
    if (!state.theme.tokens[id] && value != null && String(value).trim()) {
      if (unit === 'deg') {
        if (Number.isFinite(Number(value))) {
          state.theme.tokens[id] = Math.round(Number(value)) + unit;
          gradientMigrated = true;
        }
      } else {
        state.theme.tokens[id] = String(value).trim();
        gradientMigrated = true;
      }
    }
  }
  window.Theme.apply(state.theme.tokens);
  if (gradientMigrated) ipc.saveSettings({ bgGradient: {}, theme: state.theme });
  state.lowMemory = settings.lowMemory !== false;
  initLayout(settings);
  initFavoritesRatio(settings);
  if (Number.isFinite(Number(settings.mdOutlineWidth)) && Number(settings.mdOutlineWidth) > 0) {
    setMdOutlineWidth(Number(settings.mdOutlineWidth));
  }
  state.compactSide = 'right';
  if (Number.isFinite(Number(settings.peekWidth))) state.peekWidth = Math.round(Number(settings.peekWidth));
  if (Number.isFinite(Number(settings.peekHeight))) state.peekHeight = Math.round(Number(settings.peekHeight));
  state.modelNames = settings.modelNames || {};
  state.modelAliases = settings.modelAliases || {};
  state.shotDir = settings.shotDir || '';
  state.modelIcons = settings.modelIcons || {};
  state.poemFonts = normalizePoemFonts(settings.poemFonts);
  state.chatDetailsHeight = Number(settings.chatDetailsHeight) > 0 ? Math.round(Number(settings.chatDetailsHeight)) : 0;
  state.favorites = Array.isArray(settings.favorites) ? settings.favorites.filter((p) => typeof p === 'string' && p.trim()) : [];
  state.quickFolderName = typeof settings.quickFolderName === 'string' && settings.quickFolderName.trim() ? settings.quickFolderName.trim() : '快捷指令夹';
  renderFavorites();
  applyCompact();
  try {
    const fromXlsx = await ipc.loadPoems();
    state.poems = Array.isArray(fromXlsx) && fromXlsx.length ? fromXlsx : await (await fetch('welcome-poems.json')).json();
  } catch (err) {
    try {
      state.poems = await (await fetch('welcome-poems.json')).json();
    } catch (err2) {
      state.poems = [];
    }
  }
  if (state.poems.length) state.poemIndex = Math.floor(Math.random() * state.poems.length);
  applyPoemFonts();
  await initPoemFontSelects();
  ['tag', 'quote', 'title'].forEach(bindPoemFontSelect);
  if (!els.welcomePane) {
    const pane = document.createElement('div');
    pane.className = 'term-pane chat-pane';
    const log = document.createElement('div');
    log.className = 'chat-log';
    log.appendChild(buildWelcomePage(log));
    pane.appendChild(log);
    els.terminals.insertBefore(pane, els.terminals.firstChild);
    els.welcomePane = pane;
    updateWelcomeVisibility();
    requestAnimationFrame(() => fitPoemCard(pane.querySelector('.welcome-stage')));
  }
  await loadQuickCommands();
  refreshModelChip();
  await loadHistory();
  await loadDrivesRoot();
})();
