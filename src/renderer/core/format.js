import { state } from './state.js';
import { RANGE_KEYS, UI_SIZE_KEYS, DEFAULT_UI_SIZES, IMAGE_EXTS } from './constants.js';

export function mergeUiSizes(input) {
  const next = {};
  for (const key of UI_SIZE_KEYS) {
    const n = Number(input && input[key]);
    next[key] = Number.isFinite(n) && n > 0 ? n : DEFAULT_UI_SIZES[key];
  }
  return next;
}

export function normalizeRange(key, min, max) {
  const cur = state.ranges[key];
  let a = Math.round(Number(min));
  let b = Math.round(Number(max));
  if (!Number.isFinite(a) || a <= 0) a = cur.min;
  if (!Number.isFinite(b) || b <= 0) b = cur.max;
  if (b < a) b = a;
  return { min: a, max: b };
}

export function mergeRanges(input) {
  const next = {};
  for (const key of RANGE_KEYS) {
    if (input && input[key]) {
      next[key] = normalizeRange(key, input[key].min, input[key].max);
    } else {
      next[key] = { min: state.ranges[key].min, max: state.ranges[key].max };
    }
  }
  return next;
}

export function modelIconSrc(name) {
  const n = String(name || '');
  const mapped = state.modelIcons && state.modelIcons[n];
  if (mapped) {
    if (/^[a-zA-Z]:[\\/]/.test(mapped) || mapped.startsWith('/')) {
      return 'file:///' + encodeURI(mapped.replace(/\\/g, '/'));
    }
    return mapped;
  }
  return 'app-icon.svg';
}

export function baseName(p) {
  if (!p) return '聊天';
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

export function toChineseYear(str) {
  const numMap = { '0': '〇', '1': '一', '2': '二', '3': '三', '4': '四', '5': '五', '6': '六', '7': '七', '8': '八', '9': '九' };
  return String(str).replace(/\d/g, (m) => numMap[m]);
}

export function fmtSessionTime(ms) {
  const d = new Date(ms);
  const diff = (Date.now() - ms) / 1000;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return '今天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export function pathKey(p) {
  return String(p || '').toLowerCase().replace(/\//g, '\\').replace(/\\+$/, '');
}

export function isDrive(p) {
  return /^[A-Za-z]:\\?$/.test(p);
}

export function folderDir(p) {
  return isDrive(p) ? p.replace(/\\?$/, '\\') : p;
}

export function projectKeyOf(cwd) {
  return String(cwd || '').replace(/[^a-zA-Z0-9]/g, '-');
}

export function groupSessionsByProject(sessions) {
  const map = new Map();
  for (const s of sessions) {
    let g = map.get(s.key);
    if (!g) {
      g = { key: s.key, cwd: '', fallbackCwd: '', cwdMtime: -1, fallbackMtime: -1, latestMtime: 0, sessions: [] };
      map.set(s.key, g);
    }
    g.sessions.push(s);
    if (s.mtime > g.latestMtime) g.latestMtime = s.mtime;
    if (!s.cwd) continue;
    const matched = projectKeyOf(s.cwd).toLowerCase() === String(s.key).toLowerCase();
    if (matched && s.mtime > g.cwdMtime) {
      g.cwdMtime = s.mtime;
      g.cwd = s.cwd;
    } else if (!matched && s.mtime > g.fallbackMtime) {
      g.fallbackMtime = s.mtime;
      g.fallbackCwd = s.cwd;
    }
  }
  const groups = [];
  for (const g of map.values()) {
    const cwd = g.cwd || g.fallbackCwd;
    groups.push({
      key: g.key,
      cwd,
      name: cwd ? baseName(cwd) : String(g.key),
      count: g.sessions.length,
      latestMtime: g.latestMtime,
      sessions: g.sessions
    });
  }
  groups.sort((a, b) => b.latestMtime - a.latestMtime);
  return groups;
}

export function isImagePath(p) {
  return IMAGE_EXTS.test(String(p || ''));
}

export function fileUrl(p) {
  return 'file:///' + encodeURI(String(p).replace(/\\/g, '/'));
}

export function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function clampWidth(value, min, max) {
  const n = parseFloat(value) || 0;
  return Math.min(max, Math.max(min, n));
}
