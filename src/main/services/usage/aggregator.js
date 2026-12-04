function inRange(rec, o) {
  if (o.from && rec.startedAt < o.from) return false;
  if (o.to && rec.startedAt >= o.to) return false;
  if (o.provider && o.provider !== 'all' && rec.provider !== o.provider) return false;
  if (o.model && rec.model !== o.model) return false;
  return true;
}

function emptyUsage() {
  return { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
}

function addUsage(a, u) {
  if (!u) return;
  a.input += u.input || 0;
  a.output += u.output || 0;
  a.cacheWrite += u.cacheWrite || 0;
  a.cacheRead += u.cacheRead || 0;
}

function totalTokens(u) {
  return u.input + u.output + u.cacheWrite + u.cacheRead;
}

function summarize(requests, opts) {
  const o = opts || {};
  const usage = emptyUsage();
  const counts = { total: 0, success: 0, failed: 0, cancelled: 0, unknown: 0 };
  let cost = 0;
  let currency = null;
  let hasCost = false;
  for (const rec of requests) {
    if (!inRange(rec, o)) continue;
    counts.total++;
    if (counts[rec.status] != null) counts[rec.status]++;
    addUsage(usage, rec.usage);
    if (rec.cost != null) {
      cost += rec.cost;
      hasCost = true;
      if (rec.currency) currency = rec.currency;
    }
  }
  const base = counts.success + counts.failed;
  return {
    usage,
    tokens: totalTokens(usage),
    requests: counts.total,
    success: counts.success,
    failed: counts.failed,
    cancelled: counts.cancelled,
    unknown: counts.unknown,
    successRate: base > 0 ? Math.round((counts.success / base) * 1000) / 10 : null,
    cost: hasCost ? Math.round(cost * 1e6) / 1e6 : null,
    currency: hasCost ? currency : null
  };
}

function localDay(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function daily(requests, opts) {
  const o = opts || {};
  const days = new Map();
  for (const rec of requests) {
    if (!inRange(rec, o)) continue;
    const day = localDay(rec.startedAt);
    if (!days.has(day)) {
      days.set(day, { day, usage: emptyUsage(), tokens: 0, requests: 0, success: 0, failed: 0, cancelled: 0, unknown: 0, cost: 0, hasCost: false });
    }
    const d = days.get(day);
    d.requests++;
    if (d[rec.status] != null) d[rec.status]++;
    addUsage(d.usage, rec.usage);
    d.tokens = totalTokens(d.usage);
    if (rec.cost != null) {
      d.cost += rec.cost;
      d.hasCost = true;
    }
  }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

function byKey(requests, opts, key) {
  const o = opts || {};
  const groups = new Map();
  for (const rec of requests) {
    if (!inRange(rec, o)) continue;
    const k = rec[key] || '(unknown)';
    if (!groups.has(k)) {
      groups.set(k, { key: k, usage: emptyUsage(), tokens: 0, requests: 0, success: 0, failed: 0, cancelled: 0, unknown: 0, cost: 0, hasCost: false });
    }
    const g = groups.get(k);
    g.requests++;
    if (g[rec.status] != null) g[rec.status]++;
    addUsage(g.usage, rec.usage);
    g.tokens = totalTokens(g.usage);
    if (rec.cost != null) {
      g.cost += rec.cost;
      g.hasCost = true;
    }
  }
  return [...groups.values()].sort((a, b) => b.tokens - a.tokens);
}

function byModel(requests, opts) {
  return byKey(requests, opts, 'model');
}

function byProvider(requests, opts) {
  return byKey(requests, opts, 'provider');
}

function history(requests, opts, limit) {
  const o = opts || {};
  const out = [];
  for (let i = requests.length - 1; i >= 0; i--) {
    const rec = requests[i];
    if (!inRange(rec, o)) continue;
    out.push(rec);
    if (limit && out.length >= limit) break;
  }
  return out;
}

function toolStats(tools, opts) {
  const o = opts || {};
  const byTool = new Map();
  const counts = { total: 0, success: 0, failed: 0, unknown: 0, mcp: 0, agent: 0, builtin: 0 };
  for (const rec of tools) {
    if (o.from && rec.at < o.from) continue;
    if (o.to && rec.at >= o.to) continue;
    if (o.provider && o.provider !== 'all' && rec.provider !== o.provider) continue;
    counts.total++;
    if (counts[rec.status] != null) counts[rec.status]++;
    if (counts[rec.type] != null) counts[rec.type]++;
    const k = rec.tool || '(unknown)';
    if (!byTool.has(k)) byTool.set(k, { tool: k, type: rec.type || 'builtin', calls: 0, failed: 0, subagent: 0 });
    const t = byTool.get(k);
    t.calls++;
    if (rec.status === 'failed') t.failed++;
    if (rec.subagent) t.subagent++;
  }
  const list = [...byTool.values()].sort((a, b) => b.calls - a.calls);
  return { counts, tools: list };
}

module.exports = { summarize, daily, byModel, byProvider, history, toolStats };
