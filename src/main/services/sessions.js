const path = require('path');
const fs = require('fs');
const { shell } = require('electron');
const { CLAUDE_DIR } = require('../paths');

function projectKeyOf(cwd) {
  return String(cwd || '').replace(/[^a-zA-Z0-9]/g, '-');
}

function projectsRoot() {
  return path.join(CLAUDE_DIR, 'projects');
}

function readSessionMeta(full, size) {
  let title = '';
  let cwd = '';
  let headText = '';
  try {
    const fd = fs.openSync(full, 'r');
    try {
      const hl = Math.min(size, 262144);
      const head = Buffer.alloc(hl);
      fs.readSync(fd, head, 0, hl, 0);
      headText = head.toString('utf8');
      const tl = Math.min(size, 262144);
      const tail = Buffer.alloc(tl);
      fs.readSync(fd, tail, 0, tl, size - tl);
      const tailText = tail.toString('utf8');
      for (const line of tailText.split('\n')) {
        if (line.indexOf('"type":"ai-title"') < 0) continue;
        try {
          const o = JSON.parse(line);
          if (o.aiTitle) title = o.aiTitle;
        } catch (err) {}
      }
      for (const line of headText.split('\n')) {
        if (cwd) break;
        if (line.indexOf('"cwd"') < 0) continue;
        try {
          const o = JSON.parse(line);
          if (o.cwd) cwd = o.cwd;
        } catch (err) {}
      }
      if (!title) {
        for (const line of headText.split('\n')) {
          if (line.indexOf('"type":"user"') < 0) continue;
          try {
            const o = JSON.parse(line);
            if (o.isMeta || o.isSidechain) continue;
            const c = o.message && o.message.content;
            let t = '';
            if (typeof c === 'string') t = c;
            else if (Array.isArray(c)) {
              const b = c.find((x) => x.type === 'text');
              if (b) t = b.text;
            }
            t = String(t).trim();
            if (t && !/^<(command-name|local-command|system-reminder)/.test(t)) {
              title = t.slice(0, 40);
              break;
            }
          } catch (err) {}
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  } catch (err) {}
  return { title, cwd };
}

function listSessionsIn(dir) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch (err) {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!/\.jsonl$/i.test(name)) continue;
    const full = path.join(dir, name);
    let st;
    try {
      st = fs.statSync(full);
    } catch (err) {
      continue;
    }
    if (st.size < 500) continue;
    out.push({ id: name.replace(/\.jsonl$/i, ''), mtime: st.mtimeMs, file: full, size: st.size });
  }
  return out;
}

const metaCache = new Map();

function readSessionMetaCached(full, size, mtime) {
  const hit = metaCache.get(full);
  if (hit && hit.size === size && hit.mtime === mtime) return hit;
  const meta = readSessionMeta(full, size);
  const next = { size, mtime, title: meta.title, cwd: meta.cwd };
  metaCache.set(full, next);
  return next;
}

function listAllSessions() {
  const root = projectsRoot();
  let dirs = [];
  try {
    dirs = fs.readdirSync(root);
  } catch (err) {
    return { cwd: process.cwd(), sessions: [] };
  }
  const sessions = [];
  const seen = new Set();
  for (const d of dirs) {
    const dir = path.join(root, d);
    let st;
    try {
      st = fs.statSync(dir);
    } catch (err) {
      continue;
    }
    if (!st.isDirectory()) continue;
    const list = listSessionsIn(dir).sort((a, b) => b.mtime - a.mtime);
    for (const sess of list) {
      seen.add(sess.file);
      const meta = readSessionMetaCached(sess.file, sess.size, sess.mtime);
      sessions.push({
        id: sess.id,
        key: d,
        cwd: meta.cwd || '',
        title: meta.title || '对话',
        mtime: sess.mtime
      });
    }
  }
  for (const file of metaCache.keys()) {
    if (!seen.has(file)) metaCache.delete(file);
  }
  sessions.sort((a, b) => b.mtime - a.mtime);
  return { cwd: process.cwd(), sessions };
}

function sessionResultText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => {
    if (b.type === 'text') return b.text || '';
    if (b.type === 'image') return '[图片]';
    return '';
  }).join('\n');
}

function readSessionEvents(key, id) {
  if (!/^[A-Za-z0-9-]+$/.test(String(key)) || !/^[0-9a-fA-F-]+$/.test(String(id))) return [];
  const full = path.join(projectsRoot(), String(key), String(id) + '.jsonl');
  let raw = '';
  try {
    raw = fs.readFileSync(full, 'utf8');
  } catch (err) {
    return [];
  }
  const events = [];
  const toolResults = new Map();
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch (err) {
      continue;
    }
    if (o.isSidechain) continue;
    if (o.type === 'user') {
      if (o.isMeta) continue;
      const c = o.message && o.message.content;
      if (typeof c === 'string') {
        if (c.trim()) events.push({ role: 'user', text: c });
      } else if (Array.isArray(c)) {
        for (const b of c) {
          if (b.type === 'text') {
            const t = b.text || '';
            if (t.trim() && !/^<(command-name|local-command|system-reminder)/.test(t.trim()) && !/^\[Request interrupted by user/.test(t.trim())) {
              events.push({ role: 'user', text: t });
            }
          } else if (b.type === 'tool_result') {
            toolResults.set(b.tool_use_id, { text: sessionResultText(b.content), isError: !!b.is_error });
          }
        }
      }
    } else if (o.type === 'assistant') {
      const c = o.message && o.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (b.type === 'text') {
          if ((b.text || '').trim()) events.push({ role: 'assistant', text: b.text });
        } else if (b.type === 'thinking') {
          if ((b.thinking || '').trim()) events.push({ role: 'thinking', text: b.thinking });
        } else if (b.type === 'tool_use') {
          events.push({ role: 'tool', id: b.id, name: b.name, input: b.input });
        }
      }
    }
  }
  for (const ev of events) {
    if (ev.role !== 'tool') continue;
    const r = toolResults.get(ev.id);
    if (r) {
      ev.result = r.text;
      ev.isError = r.isError;
    }
  }
  return events.slice(-400);
}

async function deleteSession(payload) {
  const key = String((payload && payload.key) || '');
  const id = String((payload && payload.id) || '');
  if (!/^[A-Za-z0-9-]+$/.test(key) || !/^[0-9a-fA-F-]+$/.test(id)) return { ok: false, error: '无效参数' };
  const full = path.join(projectsRoot(), key, id + '.jsonl');
  try {
    await shell.trashItem(full);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = {
  projectKeyOf,
  projectsRoot,
  listAllSessions,
  readSessionEvents,
  deleteSession
};
