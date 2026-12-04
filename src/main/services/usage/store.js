const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const IS_TEST = process.argv.some((arg) => arg.startsWith('--remote-debugging-port'));
const STALE_PENDING_MS = 10 * 60 * 1000;

let dir = '';
let inited = false;
const writeQueue = [];
let writing = false;
let requests = [];
const byRid = new Map();
let tools = [];

function monthStamp(ts) {
  const d = new Date(ts);
  return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
}

function monthFile(kind, ts) {
  return path.join(dir, kind + '-' + monthStamp(ts) + '.jsonl');
}

function pump() {
  if (writing || !writeQueue.length) return;
  const job = writeQueue.shift();
  writing = true;
  fs.appendFile(job.file, job.chunk, (err) => {
    writing = false;
    pump();
  });
}

function enqueue(file, event) {
  let line = '';
  try {
    line = JSON.stringify(event);
  } catch (err) {
    return;
  }
  writeQueue.push({ file, chunk: line + '\n' });
  if (writeQueue.length > 2000) writeQueue.splice(0, writeQueue.length - 2000);
  pump();
}

function applyRequestEvent(event) {
  if (!event || typeof event !== 'object') return;
  if (event.t === 'begin') {
    if (byRid.has(event.rid)) return;
    const rec = {
      rid: event.rid,
      startedAt: event.at,
      completedAt: null,
      durationMs: null,
      status: 'pending',
      provider: event.provider || 'other',
      profile: event.profile || '',
      model: event.model || '',
      session: event.session || '',
      cwd: event.cwd || '',
      usage: null,
      cost: null,
      currency: null,
      error: null
    };
    requests.push(rec);
    byRid.set(rec.rid, rec);
    return;
  }
  if (event.t === 'settle') {
    const rec = byRid.get(event.rid);
    if (!rec || rec.status !== 'pending') return;
    rec.completedAt = event.at;
    rec.durationMs = event.at - rec.startedAt;
    rec.status = event.status;
    if (event.usage) rec.usage = event.usage;
    if (event.cost != null) {
      rec.cost = event.cost;
      rec.currency = event.currency || null;
    }
    if (event.error) rec.error = event.error;
  }
}

function appendRequest(event) {
  if (!inited) return;
  applyRequestEvent(event);
  enqueue(monthFile('requests', event.at), event);
}

function appendTool(rec) {
  if (!inited) return;
  tools.push(rec);
  enqueue(monthFile('tools', rec.at), rec);
}

function loadFile(file, isRequests) {
  let text = '';
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    return;
  }
  for (const line of text.split('\n')) {
    const s = line.trim();
    if (!s) continue;
    let obj;
    try {
      obj = JSON.parse(s);
    } catch (err) {
      continue;
    }
    if (isRequests) applyRequestEvent(obj);
    else if (obj && typeof obj === 'object' && obj.rid) tools.push(obj);
  }
}

function init() {
  inited = false;
  requests = [];
  tools = [];
  byRid.clear();
  writeQueue.length = 0;
  try {
    dir = path.join(app.getPath('userData'), 'usage', IS_TEST ? 'test' : '');
    fs.mkdirSync(dir, { recursive: true });
    const names = fs.readdirSync(dir).filter((n) => /^(requests|tools)-\d{6}\.jsonl$/.test(n)).sort();
    for (const name of names) loadFile(path.join(dir, name), /^requests-/.test(name));
    const now = Date.now();
    for (const rec of requests) {
      if (rec.status === 'pending' && now - rec.startedAt > STALE_PENDING_MS) rec.status = 'unknown';
    }
    inited = true;
  } catch (err) {
    dir = '';
    inited = false;
  }
}

function info() {
  return { dir, enabled: inited, requests: requests.length, tools: tools.length };
}

module.exports = { init, appendRequest, appendTool, getRequests: () => requests, getTools: () => tools, info };
