const store = require('./store');
const tracker = require('./tracker');
const aggregator = require('./aggregator');
const pricing = require('./pricing');
const providers = require('./providers');
const quota = require('./quota');

function init() {
  try {
    store.init();
    pricing.init();
    quota.init();
  } catch (err) {}
}

function rangeFrom(payload) {
  const p = payload || {};
  const now = Date.now();
  let from = 0;
  let to = now;
  const r = p.range;
  if (r === 'today') {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    from = d.getTime();
  } else if (r === '7d') {
    from = now - 7 * 86400000;
  } else if (r === '30d') {
    from = now - 30 * 86400000;
  } else if (r === 'month') {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    from = d.getTime();
  } else if (r && typeof r === 'object' && Number.isFinite(Number(r.from))) {
    from = Number(r.from);
    if (Number.isFinite(Number(r.to))) to = Number(r.to);
  }
  return { from, to };
}

function query(payload) {
  try {
    const p = payload || {};
    const { from, to } = rangeFrom(p);
    const opts = {
      from,
      to,
      provider: typeof p.provider === 'string' ? p.provider : '',
      model: typeof p.model === 'string' ? p.model : ''
    };
    const requests = store.getRequests();
    const tools = store.getTools();
    return {
      range: { from, to },
      summary: aggregator.summarize(requests, opts),
      daily: aggregator.daily(requests, opts),
      byModel: aggregator.byModel(requests, opts),
      byProvider: aggregator.byProvider(requests, opts),
      toolStats: aggregator.toolStats(tools, opts)
    };
  } catch (err) {
    return { range: { from: 0, to: 0 }, summary: null, daily: [], byModel: [], byProvider: [], toolStats: null };
  }
}

function history(payload) {
  try {
    const p = payload || {};
    const { from, to } = rangeFrom(p);
    const limit = Number.isFinite(Number(p.limit)) && Number(p.limit) > 0 ? Math.min(Math.round(Number(p.limit)), 500) : 100;
    return aggregator.history(store.getRequests(), { from, to, provider: typeof p.provider === 'string' ? p.provider : '', model: typeof p.model === 'string' ? p.model : '' }, limit);
  } catch (err) {
    return [];
  }
}

module.exports = { init, store, tracker, aggregator, pricing, providers, quota, query, history };
