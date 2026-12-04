import { ipc } from '../ipc.js';

const MAX_QUEUE = 4000;
const sessionId = Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 5);
const config = { enabled: true, fullText: true, frameRate: 60, maxText: 2000 };
let queue = [];
let flushTimer = null;
let dropped = 0;
let actionSeq = 0;
let currentChain = null;
let chainUntil = 0;

function pad(value, width = 2) {
  return String(value).padStart(width, '0');
}

export function stamp() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '.' + pad(d.getMilliseconds(), 3);
}

export function getConfig() {
  return config;
}

export function isEnabled() {
  return config.enabled;
}

export function clipText(value) {
  const text = String(value == null ? '' : value);
  if (!config.fullText) return { len: text.length };
  return {
    len: text.length,
    text: text.length > config.maxText ? text.slice(0, config.maxText) : text,
    clipped: text.length > config.maxText
  };
}

export function logEvent(category, name, data) {
  if (!config.enabled) return;
  try {
    queue.push({
      t: stamp(),
      p: Math.round(performance.now() * 10) / 10,
      s: sessionId,
      c: category,
      n: name,
      d: data || {}
    });
    if (queue.length > MAX_QUEUE) {
      dropped += queue.length - MAX_QUEUE;
      queue.splice(0, queue.length - MAX_QUEUE);
    }
  } catch (err) {}
}

export function flush() {
  if (!config.enabled || !queue.length) return;
  const batch = queue;
  queue = [];
  if (dropped) {
    batch.unshift({
      t: stamp(),
      p: Math.round(performance.now() * 10) / 10,
      s: sessionId,
      c: 'log',
      n: 'dropped',
      d: { count: dropped }
    });
    dropped = 0;
  }
  try {
    ipc.logAppend(batch);
  } catch (err) {
    queue = batch.concat(queue).slice(-MAX_QUEUE);
  }
}

function startFlush() {
  if (flushTimer) return;
  flushTimer = setInterval(flush, 500);
}

export function setEnabled(enabled) {
  const next = !!enabled;
  if (next === config.enabled) return;
  flush();
  config.enabled = next;
  if (next) {
    startFlush();
    logEvent('log', 'enabled', {});
  } else if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}

export function updateConfig(logging) {
  if (!logging || typeof logging !== 'object') return;
  if (logging.fullText === false) config.fullText = false;
  if (Number.isFinite(Number(logging.frameRate))) {
    config.frameRate = Math.max(5, Math.min(60, Math.round(Number(logging.frameRate))));
  }
  if (Number.isFinite(Number(logging.maxText)) && Number(logging.maxText) > 200) {
    config.maxText = Math.round(Number(logging.maxText));
  }
}

export function setChain(chain, ttl) {
  currentChain = chain || null;
  chainUntil = performance.now() + (Number(ttl) || 4000);
}

export function getChain() {
  if (!currentChain) return null;
  if (performance.now() > chainUntil) {
    currentChain = null;
    return null;
  }
  return currentChain;
}

export function beginAction(name, data) {
  const chain = 'c' + ++actionSeq;
  setChain(chain, 4000);
  logEvent('action', name, Object.assign({ chain }, data || {}));
  return chain;
}

export function initLogger(logging) {
  updateConfig(logging);
  if (logging && logging.enabled === false) config.enabled = false;
  try {
    window.__agentdockDiag = { setEnabled, flush, getConfig };
  } catch (err) {}
  if (!config.enabled) return;
  startFlush();
  logEvent('app', 'start', {
    href: location.href,
    dpr: window.devicePixelRatio,
    deviceMemory: navigator.deviceMemory || 0,
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    screen: [screen.width, screen.height, screen.availWidth, screen.availHeight],
    outer: [window.outerWidth, window.outerHeight],
    inner: [window.innerWidth, window.innerHeight]
  });
  document.addEventListener('visibilitychange', () => {
    logEvent('app', 'visibility', { hidden: document.hidden });
    flush();
  });
  window.addEventListener('pagehide', flush);
}
