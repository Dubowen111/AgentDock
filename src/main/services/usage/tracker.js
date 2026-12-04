const store = require('./store');
const pricing = require('./pricing');
const { readActiveConfig } = require('./providers');

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

function toolType(name) {
  const s = String(name || '');
  if (/^mcp__/.test(s)) return 'mcp';
  if (/^(task|agent|dispatch_agent)$/i.test(s)) return 'agent';
  return 'builtin';
}

function flushPendingTools(req) {
  if (!req.pendingTools) return;
  for (const rec of req.pendingTools.values()) {
    rec.status = 'unknown';
    rec.ms = Math.max(0, Date.now() - rec.at);
    store.appendTool(rec);
  }
  req.pendingTools.clear();
}

function settle(entry, status, extra) {
  const req = entry.usageReq;
  if (!req || req.settled) return;
  req.settled = true;
  flushPendingTools(req);
  const event = Object.assign({ t: 'settle', rid: req.rid, at: Date.now(), status }, extra || {});
  store.appendRequest(event);
}

function onRequestBegin(entry) {
  try {
    if (entry.usageReq && !entry.usageReq.settled) settle(entry, 'unknown', { error: 'superseded' });
    const cfg = readActiveConfig();
    const rid = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const now = Date.now();
    entry.usageReq = {
      rid,
      startedAt: now,
      settled: false,
      interrupted: false,
      provider: cfg.provider,
      profile: cfg.profile,
      model: cfg.model,
      pendingTools: new Map()
    };
    store.appendRequest({
      t: 'begin',
      rid,
      at: now,
      session: entry.sessionId || '',
      cwd: entry.cwd || '',
      provider: cfg.provider,
      profile: cfg.profile,
      model: cfg.model
    });
  } catch (err) {}
}

function onResult(entry, msg) {
  try {
    const req = entry.usageReq;
    if (!req || req.settled) return;
    const u = msg && msg.usage && typeof msg.usage === 'object' ? msg.usage : {};
    const usage = {
      input: num(u.input_tokens),
      output: num(u.output_tokens),
      cacheWrite: num(u.cache_creation_input_tokens),
      cacheRead: num(u.cache_read_input_tokens)
    };
    let status = 'success';
    if (msg.interrupted || req.interrupted) status = 'cancelled';
    else if (msg.is_error) status = 'failed';
    const extra = { usage };
    if (status === 'failed') extra.error = String((msg && (msg.result || msg.subtype)) || '未知错误').slice(0, 500);
    if (status === 'success') {
      const price = pricing.estimate(req.provider, req.model, usage);
      if (price) {
        extra.cost = price.cost;
        extra.currency = price.currency;
      }
    }
    settle(entry, status, extra);
  } catch (err) {}
}

function onToolUse(entry, block, parentId) {
  try {
    const req = entry.usageReq;
    if (!req || req.settled || !req.pendingTools) return;
    if (!block || typeof block.id !== 'string' || !block.id) return;
    req.pendingTools.set(block.id, {
      v: 1,
      rid: req.rid,
      session: entry.sessionId || '',
      provider: req.provider,
      tool: String(block.name || ''),
      type: toolType(block.name),
      subagent: !!parentId,
      at: Date.now(),
      status: 'running'
    });
  } catch (err) {}
}

function onToolResult(entry, block) {
  try {
    const req = entry.usageReq;
    if (!req || !req.pendingTools) return;
    const rec = req.pendingTools.get(block && block.tool_use_id);
    if (!rec) return;
    req.pendingTools.delete(block.tool_use_id);
    rec.status = block.is_error ? 'failed' : 'success';
    rec.ms = Math.max(0, Date.now() - rec.at);
    store.appendTool(rec);
  } catch (err) {}
}

function onInterrupt(entry) {
  try {
    const req = entry.usageReq;
    if (req && !req.settled) req.interrupted = true;
  } catch (err) {}
}

function onFatal(entry, text) {
  try {
    settle(entry, 'failed', { error: String(text || 'cli-fatal').slice(0, 500) });
  } catch (err) {}
}

function onExit(entry, code, silent) {
  try {
    const req = entry.usageReq;
    if (!req || req.settled) return;
    if (req.interrupted || silent) settle(entry, 'cancelled', {});
    else settle(entry, 'unknown', { error: 'cli-exit-' + code });
  } catch (err) {}
}

module.exports = { onRequestBegin, onResult, onToolUse, onToolResult, onInterrupt, onFatal, onExit };
