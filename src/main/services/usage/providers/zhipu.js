const QUERY_PATH = '/api/monitor/usage/quota/limit';
const TIMEOUT_MS = 10000;

const UNIT_HOURS = 3;
const UNIT_MONTH = 5;
const UNIT_WEEK = 6;

function windowName(item) {
  if (item.type === 'TIME_LIMIT') return '每月';
  if (item.unit === UNIT_HOURS) return (item.number || 1) + ' 小时';
  if (item.unit === UNIT_WEEK) return '每周';
  return '窗口' + (item.unit != null ? ' u' + item.unit : '') + (item.number != null ? ' x' + item.number : '');
}

function clampPercent(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function parseWindows(limits) {
  const windows = [];
  for (const item of limits) {
    if (!item || item.type !== 'TOKENS_LIMIT') continue;
    const usedPercent = clampPercent(item.percentage);
    windows.push({
      name: windowName(item),
      total: null,
      used: null,
      remaining: null,
      usedPercent,
      remainingPercent: usedPercent == null ? null : 100 - usedPercent,
      resetAt: Number.isFinite(Number(item.nextResetTime)) ? Number(item.nextResetTime) : null
    });
  }
  return windows;
}

function parseToolQuota(limits) {
  for (const item of limits) {
    if (!item || item.type !== 'TIME_LIMIT') continue;
    const total = Number(item.usage);
    const used = Number(item.currentValue);
    const remaining = Number(item.remaining);
    const details = [];
    if (Array.isArray(item.usageDetails)) {
      for (const d of item.usageDetails) {
        if (d && d.modelCode) details.push({ tool: String(d.modelCode), used: Number(d.usage) || 0 });
      }
    }
    return {
      name: windowName(item),
      total: Number.isFinite(total) ? total : null,
      used: Number.isFinite(used) ? used : null,
      remaining: Number.isFinite(remaining) ? remaining : null,
      usedPercent: clampPercent(item.percentage),
      resetAt: Number.isFinite(Number(item.nextResetTime)) ? Number(item.nextResetTime) : null,
      details
    };
  }
  return null;
}

async function queryQuota(config) {
  let root = '';
  try {
    root = new URL('/', config.baseUrl).origin;
  } catch (err) {
    return { status: 'error', error: '接口地址无效：' + config.baseUrl };
  }
  let res;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    res = await fetch(root + QUERY_PATH, {
      headers: { Authorization: 'Bearer ' + config.apiKey },
      signal: ctl.signal
    });
    clearTimeout(timer);
  } catch (err) {
    return { status: 'error', error: '网络错误或超时：' + (err && err.message ? err.message : String(err)) };
  }
  if (res.status === 401 || res.status === 403) {
    return { status: 'error', error: 'API Key 无效或无额度查询权限（HTTP ' + res.status + '）' };
  }
  if (!res.ok) {
    return { status: 'error', error: '接口返回 HTTP ' + res.status };
  }
  let body;
  try {
    body = await res.json();
  } catch (err) {
    return { status: 'error', error: '接口返回的不是 JSON 数据' };
  }
  if (!body || typeof body !== 'object' || body.code !== 200 || !body.success || !body.data || !Array.isArray(body.data.limits)) {
    return { status: 'error', error: '接口返回格式异常' + (body && body.msg ? '：' + body.msg : '') };
  }
  return {
    provider: 'zhipu',
    providerName: '智谱 GLM',
    quotaType: 'time-window',
    status: 'available',
    plan: 'GLM Coding Plan',
    level: typeof body.data.level === 'string' ? body.data.level : '',
    windows: parseWindows(body.data.limits),
    toolQuota: parseToolQuota(body.data.limits),
    source: 'provider-api',
    raw: body
  };
}

module.exports = {
  id: 'zhipu',
  name: '智谱 GLM',
  supportsQuotaQuery: true,
  queryQuota
};
