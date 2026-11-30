import { getChain, getConfig, isEnabled, logEvent } from './logger.js';

const REGIONS = [
  ['browse', '#browse-col'],
  ['fav', '#favorites'],
  ['gl', '#global-history'],
  ['cur', '#current-history'],
  ['main', '#main'],
  ['term', '#terminals'],
  ['composer', '#composer'],
  ['quickbar', '#quickbar'],
  ['prompt', '#prompt'],
  ['tabs', '#tabs'],
  ['collapse', '#collapse-btn']
];

const VARS = ['--hist-left', '--chat-left', '--hist-split', '--chat-split'];

let raf = null;
let lastSample = 0;
let lastEmit = 0;
let lastHeartbeat = 0;
let frameNo = 0;
let prev = null;

function half(value) {
  return Math.round(value * 2) / 2;
}

function rectOf(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return [half(r.left), half(r.top), half(r.width), half(r.height)];
}

function scrollOf(el) {
  if (!el) return null;
  return [Math.round(el.scrollTop), Math.round(el.scrollLeft)];
}

function readVars() {
  const cs = getComputedStyle(document.documentElement);
  const out = {};
  for (const name of VARS) out[name] = cs.getPropertyValue(name).trim();
  return out;
}

function diffList(next, before) {
  if (!before) return next;
  const out = {};
  for (const key of Object.keys(next)) {
    const a = next[key];
    const b = before[key];
    if (!a !== !b || (a && b && a.some((v, i) => v !== b[i]))) out[key] = a;
  }
  return Object.keys(out).length ? out : null;
}

function sample(now) {
  const dt = lastSample ? now - lastSample : 0;
  lastSample = now;
  const win = [
    Math.round(window.screenX),
    Math.round(window.screenY),
    window.outerWidth,
    window.outerHeight,
    window.innerWidth,
    window.innerHeight
  ];
  const rects = {};
  const scrolls = {};
  for (const [key, sel] of REGIONS) {
    const el = document.querySelector(sel);
    rects[key] = rectOf(el);
    scrolls[key] = scrollOf(el);
  }
  const vars = readVars();
  const cls = document.body.className;
  const payload = { i: ++frameNo, dt: Math.round(dt * 10) / 10 };
  let changed = false;
  if (!prev) {
    payload.w = win;
    payload.g = rects;
    payload.o = scrolls;
    payload.v = vars;
    payload.k = cls;
    changed = true;
  } else {
    if (win.some((v, i) => v !== prev.win[i])) {
      payload.w = win;
      changed = true;
    }
    const g = diffList(rects, prev.rects);
    if (g) {
      payload.g = g;
      changed = true;
    }
    const o = diffList(scrolls, prev.scrolls);
    if (o) {
      payload.o = o;
      changed = true;
    }
    const v = {};
    for (const name of VARS) {
      if (vars[name] !== prev.vars[name]) v[name] = vars[name];
    }
    if (Object.keys(v).length) {
      payload.v = v;
      changed = true;
    }
    if (cls !== prev.cls) {
      payload.k = cls;
      changed = true;
    }
  }
  prev = { win, rects, scrolls, vars, cls };
  const chain = getChain();
  if (chain) payload.ch = chain;
  if (payload.dt > 34) payload.long = 1;
  if (changed || payload.long || now - lastHeartbeat >= 1000) {
    lastHeartbeat = now;
    if (!changed && !payload.long) payload.hb = 1;
    logEvent('motion', 'f', payload);
  }
}

function tick(now) {
  raf = requestAnimationFrame(tick);
  if (!isEnabled() || document.hidden) {
    lastSample = now;
    return;
  }
  const gap = 1000 / getConfig().frameRate;
  if (now - lastEmit < gap - 2) return;
  lastEmit = now;
  sample(now);
}

export function startMotion() {
  if (raf) return;
  lastSample = 0;
  lastEmit = 0;
  prev = null;
  raf = requestAnimationFrame(tick);
}

export function stopMotion() {
  if (!raf) return;
  cancelAnimationFrame(raf);
  raf = null;
  prev = null;
}
