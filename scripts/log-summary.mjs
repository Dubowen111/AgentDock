import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const args = process.argv.slice(2);
function argValue(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : '';
}
const testMode = args.includes('--test');
const chainFilter = argValue('--chain');
const around = argValue('--around');
const maxTimeline = Number(argValue('--max')) || 120;
const logsDir = path.join(process.env.APPDATA || '', 'agentdock', 'logs', testMode ? 'test' : '');

function pickFile() {
  const explicit = argValue('--file');
  if (explicit) return explicit;
  let names = [];
  try {
    names = fs.readdirSync(logsDir).filter((n) => /^usage-\d{8}\.jsonl$/.test(n));
  } catch (err) {
    return '';
  }
  if (!names.length) return '';
  names.sort();
  return path.join(logsDir, names[names.length - 1]);
}

const file = pickFile();
if (!file) {
  console.error('没有找到日志文件。用法: node scripts/log-summary.mjs [--file 路径] [--around HH:MM[:SS]] [--chain c12] [--test]');
  process.exit(1);
}

const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
const entries = [];
for (const line of lines) {
  try {
    entries.push(JSON.parse(line));
  } catch (err) {}
}

function secondsOf(value) {
  const m = /T(\d{2}):(\d{2}):(\d{2})/.exec(value || '');
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

let filtered = entries;
if (around) {
  const parts = around.split(':').map(Number);
  const target = parts[0] * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
  filtered = filtered.filter((e) => {
    const s = secondsOf(e.t);
    return s != null && Math.abs(s - target) <= 90;
  });
}
if (chainFilter) {
  filtered = filtered.filter((e) => {
    const d = e.d || {};
    return d.chain === chainFilter || d.ch === chainFilter;
  });
}
filtered = filtered.slice().sort((a, b) => String(a.t).localeCompare(String(b.t)));

const counts = {};
for (const e of filtered) counts[e.c] = (counts[e.c] || 0) + 1;

const errors = filtered.filter((e) => e.c === 'error');
const suspects = filtered.filter((e) => e.c === 'suspect');

const motion = filtered.filter((e) => e.c === 'motion' && e.d);
const longFrames = [];
let maxFrame = 0;
const series = new Map();

function pushSeries(key, t, value) {
  if (!series.has(key)) series.set(key, []);
  series.get(key).push({ t, v: value });
}

function maxDiff(a, b) {
  if (!a || !b) return 0;
  let m = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}

for (const e of motion) {
  const d = e.d;
  if (typeof d.dt === 'number') {
    if (d.dt > maxFrame) maxFrame = d.dt;
    if (d.dt > 34) longFrames.push({ t: e.t, dt: d.dt });
  }
  if (d.w) pushSeries('window', e.t, d.w);
  if (d.g) {
    for (const key of Object.keys(d.g)) pushSeries('region:' + key, e.t, d.g[key]);
  }
}

const oscillations = [];
for (const [key, list] of series) {
  for (let i = 2; i < list.length; i++) {
    const a = list[i - 2];
    const b = list[i - 1];
    const c = list[i];
    if (maxDiff(a.v, c.v) <= 1 && maxDiff(a.v, b.v) > 4) {
      const ms = new Date(c.t) - new Date(a.t);
      if (ms >= 0 && ms <= 800) {
        oscillations.push({ key, from: a.v, mid: b.v, back: c.v, at: b.t, ms });
      }
    }
  }
}

function fmtTime(t) {
  const m = /T(\d{2}:\d{2}:\d{2}\.\d{3})/.exec(t || '');
  return m ? m[1] : String(t || '');
}

function brief(e) {
  const d = e.d || {};
  const parts = [];
  if (d.chain) parts.push('chain=' + d.chain);
  if (d.sel) parts.push('sel=' + d.sel);
  if (d.text) parts.push('text=' + String(d.text).replace(/\s+/g, ' ').slice(0, 40));
  if (d.len != null) parts.push('len=' + d.len);
  if (d.key) parts.push('key=' + d.key);
  if (d.mods) parts.push('mods=' + d.mods);
  if (d.cls != null && e.n === 'mutation') parts.push('cls=' + (String(d.cls).slice(0, 40) || '(空)'));
  if (d.vars) parts.push('vars=' + JSON.stringify(d.vars));
  if (d.inner) parts.push('inner=' + d.inner.join('x'));
  if (d.b) parts.push('bounds=' + [d.b.x, d.b.y, d.b.width, d.b.height].join(','));
  if (d.dx != null) parts.push('d=' + d.dx + ',' + d.dy);
  if (d.msg) parts.push('msg=' + String(d.msg).slice(0, 120));
  if (d.ms) parts.push('ms=' + d.ms);
  if (d.count) parts.push('count=' + d.count);
  if (d.file) parts.push('file=' + d.file);
  return parts.join(' ');
}

const timeline = filtered.filter((e) => e.c !== 'motion');
const shown = timeline.slice(-maxTimeline);

console.log('日志文件: ' + file);
console.log('记录条数: ' + filtered.length + ' / 全文件 ' + entries.length);
if (filtered.length) console.log('时间范围: ' + fmtTime(filtered[0].t) + ' ~ ' + fmtTime(filtered[filtered.length - 1].t));
console.log('分类统计: ' + JSON.stringify(counts));
console.log('');

if (errors.length) {
  console.log('== 错误 (' + errors.length + ') ==');
  for (const e of errors) console.log(' ' + fmtTime(e.t) + ' ' + JSON.stringify(e.d).slice(0, 300));
  console.log('');
}

if (suspects.length) {
  console.log('== 可疑操作 (' + suspects.length + ') ==');
  for (const e of suspects) console.log(' ' + fmtTime(e.t) + ' ' + e.n + ' ' + brief(e));
  console.log('');
}

if (oscillations.length) {
  console.log('== 位置来回跳动 (' + oscillations.length + ') ==');
  const seen = new Set();
  for (const o of oscillations) {
    const sig = o.key + o.at;
    if (seen.has(sig)) continue;
    seen.add(sig);
    console.log(' ' + fmtTime(o.at) + ' ' + o.key + ' ' + JSON.stringify(o.from) + ' -> ' + JSON.stringify(o.mid) + ' -> ' + JSON.stringify(o.back) + ' (' + o.ms + 'ms)');
    if (seen.size >= 40) break;
  }
  console.log('');
}

console.log('== 帧统计 ==');
console.log(' 逐帧记录: ' + motion.length + ' 帧, 最大帧间隔 ' + Math.round(maxFrame) + 'ms, 长帧(>34ms) ' + longFrames.length + ' 次');
if (longFrames.length) {
  const worst = longFrames.slice().sort((a, b) => b.dt - a.dt).slice(0, 5);
  console.log(' 最差: ' + worst.map((f) => fmtTime(f.t) + ' ' + Math.round(f.dt) + 'ms').join(' | '));
}
console.log('');

console.log('== 时间线 (最近 ' + shown.length + ' 条，帧记录已省略) ==');
for (const e of shown) {
  console.log(' ' + fmtTime(e.t) + ' [' + e.c + '/' + e.n + '] ' + brief(e));
}
if (timeline.length > shown.length) console.log(' ... 省略较早的 ' + (timeline.length - shown.length) + ' 条');
