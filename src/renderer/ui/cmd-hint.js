import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { BUILTIN_COMMANDS } from '../core/constants.js';
import { getPromptText, setPromptText } from '../prompt/input.js';

let cmdHintIndex = -1;

export function handleCmdHintKey(e) {
  if (els.cmdHint.classList.contains('hidden')) return false;
  const rows = els.cmdHint.querySelectorAll('.cmd-hint-row');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    cmdHintIndex = e.key === 'ArrowDown' ? Math.min(rows.length - 1, cmdHintIndex + 1) : Math.max(0, cmdHintIndex - 1);
    renderCmdHint();
    return true;
  }
  if ((e.key === 'Enter' || e.key === 'Tab') && cmdHintIndex >= 0 && rows[cmdHintIndex]) {
    e.preventDefault();
    applyCmdHint(rows[cmdHintIndex].querySelector('.cmd-name').textContent);
    return true;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    hideCmdHint();
    return true;
  }
  return false;
}

function cmdHintList() {
  const map = new Map();
  for (const pair of BUILTIN_COMMANDS) map.set(pair[0], pair[1]);
  for (const item of state.quick || []) {
    if (item && item.command) map.set(item.command, item.label || item.command);
  }
  return [...map.entries()];
}

export function hideCmdHint() {
  els.cmdHint.classList.add('hidden');
  els.cmdHint.innerHTML = '';
  cmdHintIndex = -1;
}

function renderCmdHint() {
  const value = getPromptText();
  if (!/^\/\S*$/.test(value) || value.length < 2) {
    hideCmdHint();
    return;
  }
  const q = value.toLowerCase();
  const matches = cmdHintList().filter((pair) => pair[0].toLowerCase().startsWith(q));
  if (!matches.length) {
    hideCmdHint();
    return;
  }
  els.cmdHint.innerHTML = '';
  matches.slice(0, 12).forEach((pair, idx) => {
    const row = document.createElement('div');
    row.className = 'cmd-hint-row' + (idx === cmdHintIndex ? ' active' : '');
    const name = document.createElement('span');
    name.className = 'cmd-name';
    name.textContent = pair[0];
    const desc = document.createElement('span');
    desc.className = 'cmd-desc';
    desc.textContent = pair[1];
    row.append(name, desc);
    row.addEventListener('mousedown', (e) => {
      e.preventDefault();
      applyCmdHint(pair[0]);
    });
    els.cmdHint.appendChild(row);
  });
  els.cmdHint.style.bottom = els.prompt.offsetHeight + 22 + 'px';
  els.cmdHint.classList.remove('hidden');
}

function applyCmdHint(cmd) {
  setPromptText(cmd + ' ');
  hideCmdHint();
  els.prompt.focus();
  const r = document.createRange();
  r.selectNodeContents(els.prompt);
  r.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

export function refreshCmdHint() {
  cmdHintIndex = -1;
  renderCmdHint();
}
