import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { BUILTIN_COMMANDS, SUBCOMMANDS } from '../core/constants.js';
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
    applyCmdHint(rows[cmdHintIndex]);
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

function showCmdHint(rows, buildRow) {
  els.cmdHint.innerHTML = '';
  rows.slice(0, 12).forEach((pair, idx) => {
    const row = document.createElement('div');
    row.className = 'cmd-hint-row' + (idx === cmdHintIndex ? ' active' : '');
    buildRow(row, pair);
    row.addEventListener('mousedown', (e) => {
      e.preventDefault();
      applyCmdHint(row);
    });
    els.cmdHint.appendChild(row);
  });
  els.cmdHint.style.bottom = els.prompt.offsetHeight + 22 + 'px';
  els.cmdHint.classList.remove('hidden');
}

function renderSub(root, value) {
  const rest = value.slice(root.length + 1);
  const tokens = rest.split(/\s+/);
  const partial = tokens.pop() || '';
  const base = tokens.filter(Boolean).join(' ');
  const prefix = base ? base + ' ' + partial : partial;
  const matches = (SUBCOMMANDS[root] || []).filter((pair) => pair[0].startsWith(prefix));
  if (!matches.length) {
    hideCmdHint();
    return;
  }
  showCmdHint(matches, (row, pair) => {
    row.dataset.root = root;
    row.dataset.fill = pair[0];
    const name = document.createElement('span');
    name.className = 'cmd-name';
    name.textContent = pair[0];
    const desc = document.createElement('span');
    desc.className = 'cmd-desc';
    desc.textContent = pair[1];
    row.append(name, desc);
  });
}

function renderCmdHint() {
  const value = getPromptText();
  const subRoot = Object.keys(SUBCOMMANDS).find((root) => {
    const v = value.toLowerCase();
    return v === root || v.startsWith(root + ' ') || v.startsWith(root + '\n');
  });
  if (subRoot && /^[\s\S]*\s/.test(value.slice(subRoot.length))) {
    renderSub(subRoot, value);
    return;
  }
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
  showCmdHint(matches, (row, pair) => {
    row.dataset.cmd = pair[0];
    const name = document.createElement('span');
    name.className = 'cmd-name';
    name.textContent = pair[0];
    const desc = document.createElement('span');
    desc.className = 'cmd-desc';
    desc.textContent = pair[1];
    row.append(name, desc);
  });
}

function applyCmdHint(row) {
  if (row.dataset && row.dataset.fill) {
    setPromptText('/' + row.dataset.root + ' ' + row.dataset.fill + ' ');
  } else {
    const cmd = typeof row === 'string' ? row : row.dataset.cmd;
    setPromptText(cmd + ' ');
  }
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
