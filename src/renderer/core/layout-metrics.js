import { appEl } from './els.js';
import { clampWidth } from './format.js';

export const layout = {
  histLeft: 260,
  chatLeft: 600,
  histSplit: 0,
  chatSplit: 0,
  ready: false
};

export function layoutWidth() {
  return appEl.clientWidth || window.innerWidth || 1;
}

export function layoutHeight() {
  return appEl.clientHeight || window.innerHeight || 1;
}

export function minChatWidth() {
  return Math.min(360, Math.max(240, Math.round(layoutWidth() * 0.3)));
}

export const layoutView = {
  histLeft: 260,
  chatLeft: 600,
  histSplit: 0,
  chatSplit: 0
};

export function computeLayoutView() {
  const W = layoutWidth();
  const H = layoutHeight();
  const minChat = minChatWidth();
  const view = {
    histLeft: layout.histLeft,
    chatLeft: layout.chatLeft,
    histSplit: layout.histSplit,
    chatSplit: layout.chatSplit
  };
  view.chatLeft = clampWidth(view.chatLeft, 280, Math.max(280, W - minChat));
  view.histLeft = clampWidth(view.histLeft, 120, Math.max(120, view.chatLeft - 140));
  view.chatLeft = Math.max(view.chatLeft, Math.min(view.histLeft + 140, W));
  view.histSplit = clampWidth(view.histSplit, 90, Math.max(90, H - 90));
  view.chatSplit = clampWidth(view.chatSplit, 90, Math.max(90, H - 120));
  return view;
}
