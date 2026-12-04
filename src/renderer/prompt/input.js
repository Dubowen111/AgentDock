import { els } from '../core/els.js';
import { ipc } from '../core/ipc.js';
import { pathKey, isImagePath, fileUrl } from '../core/format.js';

export function getPromptText() {
  let out = '';
  const walk = (node) => {
    if (node.nodeType === 3) {
      out += node.nodeValue;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.classList && node.classList.contains('prompt-thumb')) {
      out += '"' + (node.dataset.path || '') + '"';
      return;
    }
    if (node.classList && node.classList.contains('prompt-path-icon')) return;
    if (node.tagName === 'BR') {
      out += '\n';
      return;
    }
    const block = node.tagName === 'DIV' || node.tagName === 'P';
    if (block && out && !/\n$/.test(out)) out += '\n';
    for (const c of node.childNodes) walk(c);
  };
  for (const c of els.prompt.childNodes) walk(c);
  return out;
}

export function setPromptText(text) {
  els.prompt.textContent = text || '';
}

function promptRange() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!els.prompt.contains(r.startContainer)) return null;
  return r;
}

export function insertPromptNode(node) {
  const r = promptRange();
  if (r) {
    r.deleteContents();
    r.insertNode(node);
    r.setStartAfter(node);
    r.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  } else {
    els.prompt.appendChild(node);
    const r2 = document.createRange();
    r2.selectNodeContents(els.prompt);
    r2.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r2);
  }
  els.prompt.focus();
  els.prompt.dispatchEvent(new Event('input', { bubbles: true }));
}

export function insertPromptTextNode(text) {
  const r = promptRange();
  let pad = '';
  if (r && r.startContainer.nodeType === 3 && r.startOffset > 0) {
    const t = r.startContainer.nodeValue;
    if (!/\s/.test(t[r.startOffset - 1])) pad = ' ';
  }
  insertPromptNode(document.createTextNode(pad + text));
}

export function replacePromptThumb(oldPath, newPath) {
  let hit = false;
  els.prompt.querySelectorAll('.prompt-thumb').forEach((img) => {
    if (pathKey(img.dataset.path) === pathKey(oldPath)) {
      img.dataset.path = newPath;
      img.src = fileUrl(newPath);
      img.title = newPath;
      hit = true;
    }
  });
  return hit;
}

export function makePromptThumb(p) {
  const img = document.createElement('img');
  img.className = 'prompt-thumb';
  img.dataset.path = p;
  img.src = fileUrl(p);
  img.title = p;
  img.draggable = false;
  img.addEventListener('error', () => {
    if (!img.parentNode) return;
    img.parentNode.replaceChild(document.createTextNode('"' + p + '"'), img);
    els.prompt.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return img;
}

export function makePathIcon(p) {
  const icon = document.createElement('span');
  icon.className = 'prompt-path-icon';
  icon.contentEditable = false;
  icon.dataset.path = p;
  icon.title = p;
  icon.draggable = false;
  icon.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M3.5 1.5h5.5l3.5 3.5v9.5h-9z"></path><path d="M9 1.5v3.5h3.5"></path></svg>';
  return icon;
}

export function insertPathWithIcon(p, raw) {
  els.prompt.focus();
  const r = promptRange();
  if (r && r.startContainer.nodeType === 3 && r.startOffset > 0) {
    const t = r.startContainer.nodeValue;
    if (!/\s/.test(t[r.startOffset - 1])) insertPromptNode(document.createTextNode(' '));
  }
  insertPromptNode(makePathIcon(p));
  insertPromptNode(document.createTextNode(raw));
}

export async function insertText(text) {
  els.prompt.focus();
  const raw = String(text);
  const m = raw.match(/^"(.+)"$/);
  const candidate = m ? m[1] : raw.trim();
  if (candidate && !/\s/.test(candidate) && (isImagePath(candidate) || /[\\/]/.test(candidate))) {
    const info = await ipc.probePath(candidate);
    if (info && info.exists && info.isImage) {
      insertPromptNode(makePromptThumb(candidate));
      return;
    }
    if (info && info.exists) {
      insertPathWithIcon(candidate, raw);
      return;
    }
  }
  insertPromptTextNode(raw);
}

export async function insertPromptText(text) {
  const raw = String(text || '').trim();
  if (raw && !/\s/.test(raw) && (isImagePath(raw) || /[\\/]/.test(raw))) {
    const info = await ipc.probePath(raw);
    if (info && info.exists && info.isImage) {
      els.prompt.focus();
      insertPromptNode(makePromptThumb(raw));
      return;
    }
    if (info && info.exists) {
      insertPathWithIcon(raw, raw);
      return;
    }
  }
  els.prompt.focus();
  insertPromptTextNode(raw);
}
