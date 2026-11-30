import { beginAction, clipText, getChain, initLogger, isEnabled, logEvent } from './logger.js';
import { startMotion } from './motion.js';
import { initLogPanel } from './settings-panel.js';

const LAYOUT_VARS = ['--hist-left', '--chat-left', '--hist-split', '--chat-split'];
let installed = false;
let inputTimer = null;
let wheelTimer = null;
let wheelDx = 0;
let wheelDy = 0;
let wheelSel = '';
let clickSel = '';
let clickTimes = [];
let clickLogged = 0;

function selectorOf(el) {
  if (!(el instanceof Element)) return String(el && el.nodeName || '');
  if (el.id) return '#' + el.id;
  const parts = [];
  let node = el;
  while (node && node instanceof Element && parts.length < 4) {
    let part = node.tagName.toLowerCase();
    if (node.classList && node.classList.length) part += '.' + [...node.classList].slice(0, 3).join('.');
    parts.unshift(part);
    node = node.parentElement;
  }
  return parts.join('>');
}

function describe(el) {
  if (!(el instanceof Element)) return { sel: '' };
  let text = '';
  if (el.id !== 'prompt') {
    text = el.innerText || el.value || el.getAttribute('aria-label') || el.getAttribute('title') || '';
    text = String(text).replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  return { sel: selectorOf(el), text };
}

function mods(e) {
  const list = [];
  if (e.ctrlKey) list.push('ctrl');
  if (e.shiftKey) list.push('shift');
  if (e.altKey) list.push('alt');
  if (e.metaKey) list.push('meta');
  return list.join('+');
}

function layoutVars() {
  const cs = getComputedStyle(document.documentElement);
  const out = {};
  for (const name of LAYOUT_VARS) out[name] = cs.getPropertyValue(name).trim();
  return out;
}

function install() {
  document.addEventListener('click', (e) => {
    if (!isEnabled()) return;
    const info = describe(e.target);
    const chain = beginAction('click', Object.assign(info, { x: Math.round(e.clientX), y: Math.round(e.clientY), mods: mods(e) }));
    const now = performance.now();
    if (info.sel === clickSel) clickTimes.push(now);
    else {
      clickSel = info.sel;
      clickTimes = [now];
      clickLogged = 0;
    }
    clickTimes = clickTimes.filter((t) => now - t < 4000);
    if (clickTimes.length >= 3 && now - clickLogged > 8000) {
      clickLogged = now;
      logEvent('suspect', 'repeat-click', { sel: info.sel, count: clickTimes.length, chain });
    }
  }, true);

  document.addEventListener('dblclick', (e) => {
    if (!isEnabled()) return;
    beginAction('dblclick', describe(e.target));
  }, true);

  document.addEventListener('contextmenu', (e) => {
    if (!isEnabled()) return;
    beginAction('contextmenu', Object.assign(describe(e.target), { x: Math.round(e.clientX), y: Math.round(e.clientY) }));
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!isEnabled()) return;
    const printable = typeof e.key === 'string' && e.key.length === 1;
    beginAction('keydown', {
      key: printable ? 'char' : e.key,
      mods: mods(e),
      sel: selectorOf(e.target),
      repeat: !!e.repeat
    });
  }, true);

  document.addEventListener('input', (e) => {
    if (!isEnabled()) return;
    const el = e.target;
    if (!(el instanceof Element)) return;
    if (el.id !== 'prompt' && !/^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
    clearTimeout(inputTimer);
    inputTimer = setTimeout(() => {
      const value = el.id === 'prompt' ? el.innerText : el.value;
      const info = clipText(value);
      logEvent('input', 'text', Object.assign(info, {
        sel: selectorOf(el),
        chain: getChain(),
        focused: document.activeElement === el,
        selStart: typeof el.selectionStart === 'number' ? el.selectionStart : null,
        selEnd: typeof el.selectionEnd === 'number' ? el.selectionEnd : null
      }));
    }, 250);
  }, true);

  document.addEventListener('wheel', (e) => {
    if (!isEnabled()) return;
    wheelDx += e.deltaX;
    wheelDy += e.deltaY;
    wheelSel = selectorOf(e.target);
    if (wheelTimer) return;
    wheelTimer = setTimeout(() => {
      logEvent('action', 'wheel', { sel: wheelSel, dx: Math.round(wheelDx), dy: Math.round(wheelDy), chain: getChain() });
      wheelTimer = null;
      wheelDx = 0;
      wheelDy = 0;
    }, 250);
  }, true);

  document.addEventListener('dragstart', (e) => {
    if (!isEnabled()) return;
    beginAction('dragstart', describe(e.target));
  }, true);

  document.addEventListener('drop', (e) => {
    if (!isEnabled()) return;
    beginAction('drop', describe(e.target));
  }, true);

  window.addEventListener('resize', () => {
    if (!isEnabled()) return;
    logEvent('layout', 'resize', {
      inner: [window.innerWidth, window.innerHeight],
      outer: [window.outerWidth, window.outerHeight],
      screen: [Math.round(window.screenX), Math.round(window.screenY)],
      chain: getChain()
    });
  });

  window.addEventListener('focus', () => logEvent('app', 'focus', {}));
  window.addEventListener('blur', () => logEvent('app', 'blur', {}));

  window.addEventListener('error', (e) => {
    logEvent('error', 'window', { msg: e.message, src: e.filename, line: e.lineno, col: e.colno });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason;
    const text = reason && (reason.stack || reason.message) ? reason.stack || reason.message : String(reason);
    logEvent('error', 'rejection', { msg: String(text).slice(0, 2000) });
  });

  const observer = new MutationObserver(() => {
    logEvent('layout', 'mutation', {
      cls: document.body.className,
      style: String(document.documentElement.getAttribute('style') || '').slice(0, 800),
      vars: layoutVars(),
      chain: getChain()
    });
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.duration > 50) logEvent('perf', 'longtask', { ms: Math.round(entry.duration), at: Math.round(entry.startTime) });
      }
    }).observe({ entryTypes: ['longtask'] });
  } catch (err) {}
}

export function initDiagnostics(settings) {
  initLogger(settings && settings.logging);
  startMotion();
  if (!installed) {
    installed = true;
    install();
  }
  initLogPanel();
}
