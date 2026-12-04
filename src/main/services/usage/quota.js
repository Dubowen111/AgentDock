const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { sendToRenderer } = require('../../state');
const { readActiveConfig } = require('./providers');
const zhipu = require('./providers/zhipu');

const IS_TEST = process.argv.some((arg) => arg.startsWith('--remote-debugging-port'));
const CACHE_TTL = 5 * 60 * 1000;
const AUTO_REFRESH_MS = 5 * 60 * 1000;

const ADAPTERS = { zhipu };

let cache = null;
let inFlight = null;
let timer = null;

function cacheFile() {
  return path.join(app.getPath('userData'), 'usage', IS_TEST ? 'test' : '', 'quota-cache.json');
}

function loadPersisted() {
  try {
    const data = JSON.parse(fs.readFileSync(cacheFile(), 'utf8'));
    if (data && typeof data === 'object' && data.quota) return data;
  } catch (err) {}
  return null;
}

function persist() {
  if (!cache || !cache.quota) return;
  try {
    fs.mkdirSync(path.dirname(cacheFile()), { recursive: true });
    fs.writeFileSync(cacheFile(), JSON.stringify(cache));
  } catch (err) {}
}

function readContext() {
  const cfg = readActiveConfig();
  return {
    provider: cfg.provider,
    profile: cfg.profile,
    model: cfg.model,
    baseUrl: cfg.baseUrl,
    apiKey: cfg.apiKey
  };
}

function view(cached) {
  return {
    provider: cache ? cache.provider : '',
    profile: cache ? cache.profile : '',
    model: cache ? cache.model : '',
    quota: cache ? cache.quota : null,
    fetchedAt: cache ? cache.fetchedAt : 0,
    lastSuccessAt: cache ? cache.lastSuccessAt : 0,
    lastError: cache ? cache.lastError : null,
    cached: !!cached,
    expiresAt: cache ? cache.expiresAt : 0
  };
}

async function getQuota(force) {
  const ctx = readContext();
  if (!force && cache && cache.provider === ctx.provider && Date.now() < cache.expiresAt) {
    return view(true);
  }
  if (inFlight) return inFlight;
  const adapter = ADAPTERS[ctx.provider];
  if (!adapter || !adapter.supportsQuotaQuery) {
    cache = {
      provider: ctx.provider,
      profile: ctx.profile,
      model: ctx.model,
      quota: {
        provider: ctx.provider,
        quotaType: 'unsupported',
        status: 'unsupported',
        error: '该供应商暂不支持额度查询，以下为本地统计'
      },
      fetchedAt: Date.now(),
      expiresAt: Date.now() + CACHE_TTL,
      lastSuccessAt: 0,
      lastError: null
    };
    return view(false);
  }
  if (!ctx.baseUrl || !ctx.apiKey) {
    cache = {
      provider: ctx.provider,
      profile: ctx.profile,
      model: ctx.model,
      quota: {
        provider: ctx.provider,
        quotaType: 'unsupported',
        status: 'unsupported',
        error: '当前配置缺少接口地址或密钥，无法查询额度'
      },
      fetchedAt: Date.now(),
      expiresAt: Date.now() + CACHE_TTL,
      lastSuccessAt: 0,
      lastError: null
    };
    return view(false);
  }
  inFlight = (async () => {
    try {
      const quota = await adapter.queryQuota(ctx);
      const now = Date.now();
      if (quota && quota.status === 'available') {
        quota.updatedAt = now;
        cache = {
          provider: ctx.provider,
          profile: ctx.profile,
          model: ctx.model,
          quota,
          fetchedAt: now,
          expiresAt: now + CACHE_TTL,
          lastSuccessAt: now,
          lastError: null
        };
        persist();
      } else {
        const prevQuota = cache && cache.provider === ctx.provider ? cache.quota : null;
        const prevSuccess = cache && cache.provider === ctx.provider ? cache.lastSuccessAt : 0;
        cache = {
          provider: ctx.provider,
          profile: ctx.profile,
          model: ctx.model,
          quota: prevQuota,
          fetchedAt: now,
          expiresAt: now + 30 * 1000,
          lastSuccessAt: prevSuccess,
          lastError: (quota && quota.error) || '额度查询失败'
        };
      }
      return view(false);
    } catch (err) {
      const now = Date.now();
      const prevQuota = cache && cache.provider === ctx.provider ? cache.quota : null;
      const prevSuccess = cache && cache.provider === ctx.provider ? cache.lastSuccessAt : 0;
      cache = {
        provider: ctx.provider,
        profile: ctx.profile,
        model: ctx.model,
        quota: prevQuota,
        fetchedAt: now,
        expiresAt: now + 30 * 1000,
        lastSuccessAt: prevSuccess,
        lastError: err && err.message ? err.message : String(err)
      };
      return view(false);
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

function invalidate() {
  if (!cache) return;
  cache.expiresAt = 0;
  getQuota(true).then((v) => sendToRenderer('usage:quota', v)).catch(() => {});
}

function notify() {
  getQuota(false).then((v) => sendToRenderer('usage:quota', v)).catch(() => {});
}

function startAutoRefresh() {
  stopAutoRefresh();
  timer = setInterval(() => {
    getQuota(true).then((v) => sendToRenderer('usage:quota', v)).catch(() => {});
  }, AUTO_REFRESH_MS);
}

function stopAutoRefresh() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function init() {
  stopAutoRefresh();
  cache = loadPersisted();
  if (cache) cache.expiresAt = 0;
  startAutoRefresh();
  getQuota(true).catch(() => {});
}

module.exports = { init, getQuota, invalidate, notify, stopAutoRefresh };
