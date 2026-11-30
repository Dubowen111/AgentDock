import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { DEFAULT_UI_SIZES } from '../core/constants.js';
import { clampWidth } from '../core/format.js';
import { layout, layoutView, layoutWidth, layoutHeight, minChatWidth, computeLayoutView } from '../core/layout-metrics.js';
import { getMdOutlineWidth } from '../files/tabs.js';
import { getFavoritesRatio, applyFavoritesRatio } from '../browse/browse.js';

export function fillSizeInputs() {
  const H = layoutHeight();
  const view = computeLayoutView();
  const s = state.uiSizes;
  els.fontScale.value = Math.round(state.fontScale * 100);
  els.peekWidth.value = state.peekWidth ? Math.round(state.peekWidth) : '';
  els.peekHeight.value = state.peekHeight ? Math.round(state.peekHeight) : '';
  els.uiHistLeft.value = Math.round(view.histLeft);
  els.uiHistoryWidth.value = Math.round(view.chatLeft - view.histLeft);
  els.uiCurrentHeight.value = Math.round(H - view.histSplit);
  els.uiInputHeight.value = Math.round(H - view.chatSplit);
  els.uiMdOutline.value = Math.round(getMdOutlineWidth());
  els.uiFavRatio.value = Math.round(getFavoritesRatio() * 100);
  els.uiColHead.value = s.colHead;
  els.uiColResizer.value = s.colResizer;
  els.uiRowResizer.value = s.rowResizer;
  els.uiScrollbar.value = s.scrollbar;
  els.uiScrollbarRadius.value = s.scrollbarRadius;
  els.uiListPadLeft.value = s.listPadLeft;
  els.uiListPadRight.value = s.listPadRight;
  els.uiListPadTop.value = s.listPadTop;
  els.uiListPadBottom.value = s.listPadBottom;
  els.uiCardPadX.value = s.cardPadX;
  els.uiCardPadY.value = s.cardPadY;
  els.uiCardGap.value = s.cardGap;
  els.uiIconGap.value = s.iconGap;
  els.uiSkillMenuW.value = s.skillMenuWidth;
  els.uiSkillMenuH.value = s.skillMenuHeight;
  els.uiSkillDetailW.value = s.skillDetailWidth;
  els.uiSkillDetailH.value = s.skillDetailHeight;
  els.rangeBrowseMin.value = state.ranges.browseWidth.min;
  els.rangeBrowseMax.value = state.ranges.browseWidth.max;
  els.rangeHistoryMin.value = state.ranges.historyWidth.min;
  els.rangeHistoryMax.value = state.ranges.historyWidth.max;
  els.rangeCurrentMin.value = state.ranges.currentHeight.min;
  els.rangeCurrentMax.value = state.ranges.currentHeight.max;
  els.rangeCompactMin.value = state.ranges.compactWidth.min;
  els.rangeCompactMax.value = state.ranges.compactWidth.max;
}

export function applyUiSizes(sizes) {
  const s = Object.assign({}, DEFAULT_UI_SIZES, sizes || {});
  state.uiSizes = s;
  const style = document.documentElement.style;
  style.setProperty('--ui-col-resizer', s.colResizer + 'px');
  style.setProperty('--ui-row-resizer', s.rowResizer + 'px');
  style.setProperty('--ui-scrollbar', s.scrollbar + 'px');
  style.setProperty('--ui-scrollbar-radius', s.scrollbarRadius + 'px');
  style.setProperty('--ui-list-pad-left', s.listPadLeft + 'px');
  style.setProperty('--ui-list-pad-right', s.listPadRight + 'px');
  style.setProperty('--ui-list-pad-top', s.listPadTop + 'px');
  style.setProperty('--ui-list-pad-bottom', s.listPadBottom + 'px');
  style.setProperty('--ui-card-pad-x', s.cardPadX + 'px');
  style.setProperty('--ui-card-pad-y', s.cardPadY + 'px');
  style.setProperty('--ui-card-gap', s.cardGap + 'px');
  style.setProperty('--ui-icon-gap', s.iconGap + 'px');
  style.setProperty('--ui-col-head', s.colHead + 'px');
  style.setProperty('--ui-skill-menu-w', s.skillMenuWidth + 'px');
  style.setProperty('--ui-skill-menu-h', s.skillMenuHeight + 'px');
  style.setProperty('--ui-skill-detail-w', s.skillDetailWidth + 'px');
  style.setProperty('--ui-skill-detail-h', s.skillDetailHeight + 'px');
}

export function applyFontScale(percent) {
  const n = Number(percent);
  const scale = Number.isFinite(n) && n > 0 ? Math.max(0.5, Math.min(2, n / 100)) : 1;
  state.fontScale = scale;
  document.documentElement.style.setProperty('--font-scale', String(scale));
}

function applyRangesToLayout() {
  if (!layout.ready) return;
  const view = computeLayoutView();
  const browse = state.ranges.browseWidth;
  const history = state.ranges.historyWidth;
  const current = state.ranges.currentHeight;
  const H = layoutHeight();
  layout.histLeft = clampWidth(view.histLeft, browse.min, browse.max);
  const strip = clampWidth(view.chatLeft - view.histLeft, history.min, history.max);
  layout.chatLeft = layout.histLeft + strip;
  const h3 = clampWidth(H - view.histSplit, current.min, current.max);
  layout.histSplit = H - h3;
  layout.chatSplit = view.chatSplit;
  applyLayoutVars();
}

export function applyLayoutVars() {
  const view = computeLayoutView();
  layoutView.histLeft = view.histLeft;
  layoutView.chatLeft = view.chatLeft;
  layoutView.histSplit = view.histSplit;
  layoutView.chatSplit = view.chatSplit;
  const style = document.documentElement.style;
  style.setProperty('--hist-left', Math.round(view.histLeft) + 'px');
  style.setProperty('--chat-left', Math.round(view.chatLeft) + 'px');
  style.setProperty('--hist-split', Math.round(view.histSplit) + 'px');
  style.setProperty('--chat-split', Math.round(view.chatSplit) + 'px');
}

export function initLayout(settings) {
  const H = layoutHeight();
  const browse = state.ranges.browseWidth;
  const current = state.ranges.currentHeight;
  const savedHist = Number(settings.histLeft);
  const savedChat = Number(settings.chatLeft);
  layout.histLeft = Number.isFinite(savedHist) && savedHist > 0 ? savedHist : clampWidth(260, browse.min, browse.max);
  layout.chatLeft = Number.isFinite(savedChat) && savedChat > 0 ? savedChat : layout.histLeft + 340;
  const savedH3 = Number(settings.currentHeight);
  const h3 = Number.isFinite(savedH3) && savedH3 > 0 ? savedH3 : clampWidth(Math.round(H * 0.2), current.min, current.max);
  layout.histSplit = H - h3;
  const savedH5 = Number(settings.inputHeight);
  const h5 = Number.isFinite(savedH5) && savedH5 > 0 ? savedH5 : clampWidth(Math.round(H * 0.2), 120, Math.max(120, Math.min(Math.round(H * 0.6), H - 90)));
  layout.chatSplit = H - h5;
  layout.ready = true;
  applyLayoutVars();
}

export function saveLayout() {
  const H = layoutHeight();
  const view = computeLayoutView();
  ipc.saveSettings({
    histLeft: Math.round(view.histLeft),
    chatLeft: Math.round(view.chatLeft),
    histSplit: Math.round(view.histSplit),
    chatSplit: Math.round(view.chatSplit),
    currentHeight: Math.round(H - view.histSplit),
    inputHeight: Math.round(H - view.chatSplit)
  });
}

function bindLayoutDrag(handle, kind) {
  if (!handle) return;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let base = null;

  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !layout.ready) return;
    e.preventDefault();
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    base = {
      histLeft: layoutView.histLeft,
      chatLeft: layoutView.chatLeft,
      histSplit: layoutView.histSplit,
      chatSplit: layoutView.chatSplit
    };
    document.body.classList.add('resizing');
    document.body.style.cursor = kind === 'hist-split' || kind === 'chat-split' ? 'row-resize' : 'col-resize';
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const W = layoutWidth();
    const H = layoutHeight();
    if (kind === 'hist-left') {
      const browse = state.ranges.browseWidth;
      const stripMin = Math.max(140, Math.min(state.ranges.historyWidth.min, 240));
      const minChat = minChatWidth();
      const desired = base.histLeft + e.clientX - startX;
      const slackLimit = base.chatLeft - stripMin;
      if (desired <= slackLimit) {
        layout.histLeft = clampWidth(desired, browse.min, Math.min(browse.max, slackLimit));
        layout.chatLeft = base.chatLeft;
      } else {
        layout.histLeft = clampWidth(desired, browse.min, Math.min(browse.max, W - minChat - stripMin));
        layout.chatLeft = layout.histLeft + stripMin;
      }
    } else if (kind === 'chat-left') {
      const history = state.ranges.historyWidth;
      const stripMin = Math.max(140, Math.min(history.min, 240));
      const minChat = minChatWidth();
      layout.chatLeft = clampWidth(base.chatLeft + e.clientX - startX, base.histLeft + stripMin, Math.min(base.histLeft + history.max, Math.max(base.histLeft + stripMin, W - minChat)));
    } else if (kind === 'hist-split') {
      const current = state.ranges.currentHeight;
      const h3 = clampWidth(H - (base.histSplit + e.clientY - startY), Math.max(90, current.min), Math.max(90, Math.min(current.max, H - 90)));
      layout.histSplit = H - h3;
    } else if (kind === 'chat-split') {
      const h5 = clampWidth(H - (base.chatSplit + e.clientY - startY), 120, Math.max(120, Math.min(Math.round(H * 0.6), H - 90)));
      layout.chatSplit = H - h5;
    }
    applyLayoutVars();
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove('resizing');
    document.body.style.cursor = '';
    saveLayout();
  });
}

bindLayoutDrag(els.resizerBrowse, 'hist-left');
bindLayoutDrag(els.resizerHistory, 'chat-left');
bindLayoutDrag(els.resizerCurrent, 'hist-split');
bindLayoutDrag(els.resizerPrompt, 'chat-split');

window.addEventListener('resize', () => {
  if (!layout.ready) return;
  applyLayoutVars();
  applyFavoritesRatio(false);
});
