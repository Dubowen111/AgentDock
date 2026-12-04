import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';

const STATUS_LABELS = { success: '成功', failed: '失败', cancelled: '中断', unknown: '未知', pending: '进行中' };
const TOKEN_KEYS = [
  { key: 'input', label: '输入' },
  { key: 'output', label: '输出' },
  { key: 'cacheWrite', label: '缓存写入' },
  { key: 'cacheRead', label: '缓存读取' }
];
const PROVIDER_NAMES = {
  zhipu: '智谱 GLM',
  deepseek: 'DeepSeek',
  kimi: 'Kimi',
  qwen: 'Qwen',
  openai: 'OpenAI',
  claude: 'Claude',
  other: '其他'
};

let filters = { range: 'today', provider: '', model: '' };
let pricingDraft = null;
let bound = false;

function fmtTokens(n) {
  if (!Number.isFinite(n)) return '--';
  if (n < 10000) return String(Math.round(n));
  if (n < 100000000) return (n / 10000).toFixed(1) + '万';
  return (n / 100000000).toFixed(2) + '亿';
}

function fmtMoney(cost, currency) {
  if (cost == null) return null;
  const sym = currency === 'USD' ? '$' : '¥';
  return sym + (Number.isFinite(Number(cost)) ? Number(cost).toFixed(2) : '--');
}

function fmtTime(ts) {
  if (!ts) return '--';
  const d = new Date(ts);
  const pad = (v) => String(v).padStart(2, '0');
  return (d.getMonth() + 1) + '-' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

function fmtDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '--';
  if (ms < 1000) return Math.round(ms) + 'ms';
  if (ms < 60000) return (ms / 1000).toFixed(1) + 's';
  return Math.round(ms / 60000) + '分' + Math.round((ms % 60000) / 1000) + '秒';
}

function fmtReset(ts) {
  if (!ts) return '未知';
  const d = new Date(ts);
  const pad = (v) => String(v).padStart(2, '0');
  return (d.getMonth() + 1) + '-' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function card(label, value, sub, cls) {
  const el = document.createElement('div');
  el.className = 'usage-card' + (cls ? ' ' + cls : '');
  const v = document.createElement('div');
  v.className = 'usage-card-value';
  v.textContent = value;
  const l = document.createElement('div');
  l.className = 'usage-card-label';
  l.textContent = label;
  el.append(v, l);
  if (sub) {
    const s = document.createElement('div');
    s.className = 'usage-card-sub';
    s.textContent = sub;
    el.appendChild(s);
  }
  return el;
}

function sectionTable(heads, rows) {
  const wrap = document.createElement('div');
  wrap.className = 'usage-table';
  const head = document.createElement('div');
  head.className = 'usage-tr usage-th';
  for (const h of heads) {
    const c = document.createElement('span');
    c.textContent = h;
    head.appendChild(c);
  }
  wrap.appendChild(head);
  if (!rows.length) {
    const empty = document.createElement('div');
    empty.className = 'usage-empty';
    empty.textContent = '暂无数据';
    wrap.appendChild(empty);
    return wrap;
  }
  for (const row of rows) {
    const tr = document.createElement('div');
    tr.className = 'usage-tr';
    for (const cell of row) {
      const c = document.createElement('span');
      c.textContent = cell;
      tr.appendChild(c);
    }
    wrap.appendChild(tr);
  }
  return wrap;
}

function renderChart(daily) {
  const box = els.usageChart;
  box.innerHTML = '';
  const legend = els.usageLegend;
  legend.innerHTML = '';
  if (!daily || !daily.length) {
    const empty = document.createElement('div');
    empty.className = 'usage-empty';
    empty.textContent = '暂无数据';
    box.appendChild(empty);
    return;
  }
  const max = Math.max.apply(null, daily.map((d) => d.tokens || 0)) || 1;
  const recent = daily.slice(-30);
  const barArea = document.createElement('div');
  barArea.className = 'usage-chart-bars';
  for (const d of recent) {
    const col = document.createElement('div');
    col.className = 'usage-chart-col';
    const bar = document.createElement('div');
    bar.className = 'usage-chart-bar';
    const h = Math.max(2, Math.round(((d.tokens || 0) / max) * 100));
    bar.style.height = h + '%';
    const parts = [
      { key: 'input', cls: 'p-in' },
      { key: 'output', cls: 'p-out' },
      { key: 'cacheWrite', cls: 'p-cw' },
      { key: 'cacheRead', cls: 'p-cr' }
    ];
    const total = d.tokens || 0;
    for (const p of parts.reverse()) {
      const v = d.usage ? d.usage[p.key] || 0 : 0;
      if (!v) continue;
      const seg = document.createElement('div');
      seg.className = 'usage-chart-seg ' + p.cls;
      seg.style.flex = '0 0 ' + (total ? (v / total) * 100 : 0) + '%';
      bar.appendChild(seg);
    }
    bar.title = d.day + '：共 ' + fmtTokens(total) + '（输入 ' + fmtTokens(d.usage ? d.usage.input : 0) + '，输出 ' + fmtTokens(d.usage ? d.usage.output : 0) + '，缓存写 ' + fmtTokens(d.usage ? d.usage.cacheWrite : 0) + '，缓存读 ' + fmtTokens(d.usage ? d.usage.cacheRead : 0) + '）';
    const label = document.createElement('div');
    label.className = 'usage-chart-label';
    label.textContent = d.day.slice(5);
    col.append(bar, label);
    barArea.appendChild(col);
  }
  box.appendChild(barArea);
  for (const t of TOKEN_KEYS) {
    const item = document.createElement('span');
    item.className = 'usage-legend-item';
    const dot = document.createElement('i');
    dot.className = 'usage-dot dot-' + t.key;
    item.append(dot, document.createTextNode(t.label));
    legend.appendChild(item);
  }
}

function renderOverview(summary) {
  const box = els.usageOverview;
  box.innerHTML = '';
  if (!summary) return;
  const rate = summary.successRate == null ? '--' : summary.successRate + '%';
  const cost = fmtMoney(summary.cost, summary.currency) || '价格未配置';
  box.append(
    card('总 Token', fmtTokens(summary.tokens), summary.requests + ' 次请求'),
    card('成功率', rate, '成功 ' + summary.success + ' / 失败 ' + summary.failed),
    card('中断次数', String(summary.cancelled), '不计入成功率'),
    card('预估费用', cost, summary.currency || ''),
    card('未知状态', String(summary.unknown), '进程异常退出')
  );
}

function renderTokenCards(summary) {
  const box = els.usageTokens;
  box.innerHTML = '';
  if (!summary) return;
  for (const t of TOKEN_KEYS) {
    box.appendChild(card(t.label + ' Token', fmtTokens(summary.usage ? summary.usage[t.key] : 0)));
  }
}

function renderRequests(summary) {
  const box = els.usageRequests;
  box.innerHTML = '';
  if (!summary) return;
  const rate = summary.successRate == null ? '--' : summary.successRate + '%';
  box.append(
    card('总请求', String(summary.requests)),
    card('成功', String(summary.success)),
    card('失败', String(summary.failed)),
    card('中断', String(summary.cancelled)),
    card('成功率', rate)
  );
}

function renderTools(toolStats, quotaView) {
  const box = els.usageTools;
  box.innerHTML = '';
  const official = document.createElement('div');
  official.className = 'usage-tool-official';
  const tq = quotaView && quotaView.quota && quotaView.quota.toolQuota;
  if (tq) {
    const head = document.createElement('div');
    head.className = 'usage-tool-head';
    head.textContent = '官方套餐 ' + tq.name + '工具额度（' + (quotaView.quota.providerName || '') + '）';
    official.appendChild(head);
    const pct = tq.total ? Math.round(((tq.used || 0) / tq.total) * 100) : null;
    const bar = document.createElement('div');
    bar.className = 'usage-meter';
    const fill = document.createElement('div');
    fill.className = 'usage-meter-fill';
    fill.style.width = (pct == null ? 0 : pct) + '%';
    bar.appendChild(fill);
    official.appendChild(bar);
    const info = document.createElement('div');
    info.className = 'usage-tool-info';
    info.textContent =
      '已用 ' + (tq.used != null ? tq.used : '--') + ' / 总量 ' + (tq.total != null ? tq.total : '--') +
      '，剩余 ' + (tq.remaining != null ? tq.remaining : '--') +
      (tq.resetAt ? '，重置于 ' + fmtReset(tq.resetAt) : '') +
      '（供应商官方数据，与本地调用记录相互独立）';
    official.appendChild(info);
    if (Array.isArray(tq.details) && tq.details.length) {
      const detail = document.createElement('div');
      detail.className = 'usage-tool-info';
      detail.textContent = '明细：' + tq.details.map((d) => d.tool + ' ' + d.used).join(' · ');
      official.appendChild(detail);
    }
  } else {
    const note = document.createElement('div');
    note.className = 'usage-tool-none';
    note.textContent = '当前供应商未提供官方工具额度接口，以下为本地工具调用记录（不代表套餐扣减）。';
    official.appendChild(note);
  }
  box.appendChild(official);

  if (!toolStats || !toolStats.counts || !toolStats.counts.total) {
    const empty = document.createElement('div');
    empty.className = 'usage-empty';
    empty.textContent = '本地暂无工具调用记录';
    box.appendChild(empty);
    return;
  }
  const c = toolStats.counts;
  const local = document.createElement('div');
  local.className = 'usage-tool-local';
  local.textContent = '本地记录：共 ' + c.total + ' 次调用（成功 ' + c.success + '，失败 ' + c.failed + '；MCP ' + c.mcp + '，子代理 ' + c.agent + '）';
  box.appendChild(local);
  const rows = toolStats.tools.slice(0, 12).map((t) => [t.tool, t.type === 'mcp' ? 'MCP' : t.type === 'agent' ? '子代理' : '内置', String(t.calls), String(t.failed)]);
  box.appendChild(sectionTable(['工具', '类型', '调用次数', '失败'], rows));
}

function renderCost(summary, byModel, byProvider) {
  const box = els.usageCost;
  box.innerHTML = '';
  if (!summary) return;
  if (summary.cost == null) {
    const note = document.createElement('div');
    note.className = 'usage-empty';
    note.textContent = '价格未配置：在下方价格表中填写单价后，费用将按 Token 分类估算（本地估算，非官方账单）。';
    box.appendChild(note);
    return;
  }
  const head = document.createElement('div');
  head.className = 'usage-cost-total';
  head.textContent = '预估费用合计 ' + fmtMoney(summary.cost, summary.currency) + '（' + (summary.currency || '') + '，本地估算）';
  box.appendChild(head);
  const modelRows = byModel.filter((m) => m.hasCost).map((m) => [m.key, String(m.requests), fmtTokens(m.tokens), fmtMoney(m.cost, summary.currency)]);
  const providerRows = byProvider.filter((p) => p.hasCost).map((p) => [PROVIDER_NAMES[p.key] || p.key, String(p.requests), fmtTokens(p.tokens), fmtMoney(p.cost, summary.currency)]);
  const cols = document.createElement('div');
  cols.className = 'usage-cols';
  const c1 = document.createElement('div');
  const h1 = document.createElement('div');
  h1.className = 'usage-subhead';
  h1.textContent = '按模型';
  c1.append(h1, sectionTable(['模型', '请求', 'Token', '费用'], modelRows));
  const c2 = document.createElement('div');
  const h2 = document.createElement('div');
  h2.className = 'usage-subhead';
  h2.textContent = '按供应商';
  c2.append(h2, sectionTable(['供应商', '请求', 'Token', '费用'], providerRows));
  cols.append(c1, c2);
  box.appendChild(cols);
}

function renderHistory(history) {
  const box = els.usageHistory;
  box.innerHTML = '';
  const rows = (history || []).map((r) => [
    fmtTime(r.startedAt),
    STATUS_LABELS[r.status] || r.status,
    r.model || '--',
    r.usage ? fmtTokens(r.usage.input + r.usage.output + r.usage.cacheWrite + r.usage.cacheRead) : '--',
    fmtDuration(r.durationMs)
  ]);
  box.appendChild(sectionTable(['时间', '状态', '模型', 'Token', '耗时'], rows));
}

function renderRankings(byModel, byProvider) {
  const box = els.usageCost;
  const cols = document.createElement('div');
  cols.className = 'usage-cols';
  const c1 = document.createElement('div');
  const h1 = document.createElement('div');
  h1.className = 'usage-subhead';
  h1.textContent = '模型用量排行';
  const modelRows = byModel.map((m) => [m.key || '(未知)', String(m.requests), fmtTokens(m.tokens)]);
  c1.append(h1, sectionTable(['模型', '请求', 'Token'], modelRows));
  const c2 = document.createElement('div');
  const h2 = document.createElement('div');
  h2.className = 'usage-subhead';
  h2.textContent = '供应商用量';
  const providerRows = byProvider.map((p) => [PROVIDER_NAMES[p.key] || p.key, String(p.requests), fmtTokens(p.tokens)]);
  c2.append(h2, sectionTable(['供应商', '请求', 'Token'], providerRows));
  cols.append(c1, c2);
  box.appendChild(cols);
}

function renderPricing(byModel) {
  const box = els.usagePricing;
  box.innerHTML = '';
  if (!pricingDraft) return;
  const keys = new Set(Object.keys(pricingDraft));
  for (const m of byModel) if (m.key && m.key !== '(unknown)') keys.add(m.key);
  const sorted = [...keys].sort();
  if (!sorted.length) {
    const empty = document.createElement('div');
    empty.className = 'usage-empty';
    empty.textContent = '暂无模型记录，发生请求后可在此配置价格';
    box.appendChild(empty);
    return;
  }
  for (const key of sorted) {
    const p = pricingDraft[key] || { input: 0, output: 0, cacheWrite: 0, cacheRead: 0, currency: 'CNY' };
    const row = document.createElement('div');
    row.className = 'usage-price-row';
    const name = document.createElement('span');
    name.className = 'usage-price-name';
    name.textContent = key.replace('|', ' · ');
    name.title = key;
    row.appendChild(name);
    const fields = [
      { k: 'input', label: '输入' },
      { k: 'output', label: '输出' },
      { k: 'cacheWrite', label: '缓存写' },
      { k: 'cacheRead', label: '缓存读' }
    ];
    for (const f of fields) {
      const wrap = document.createElement('label');
      wrap.className = 'usage-price-field';
      const lab = document.createElement('span');
      lab.textContent = f.label;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.step = 'any';
      input.value = p[f.k] || 0;
      input.dataset.priceKey = key;
      input.dataset.priceField = f.k;
      wrap.append(lab, input);
      row.appendChild(wrap);
    }
    const cur = document.createElement('select');
    cur.className = 'usage-price-cur';
    cur.dataset.priceKey = key;
    cur.dataset.priceField = 'currency';
    cur.appendChild(new Option('¥ CNY', 'CNY'));
    cur.appendChild(new Option('$ USD', 'USD'));
    cur.value = p.currency || 'CNY';
    row.appendChild(cur);
    box.appendChild(row);
  }
}

async function savePricing() {
  if (!pricingDraft) return;
  const inputs = els.usagePricing.querySelectorAll('[data-price-key]');
  for (const el of inputs) {
    const key = el.dataset.priceKey;
    const field = el.dataset.priceField;
    if (!pricingDraft[key]) pricingDraft[key] = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0, currency: 'CNY' };
    if (field === 'currency') pricingDraft[key].currency = el.value;
    else pricingDraft[key][field] = Number(el.value) || 0;
  }
  const res = await ipc.usageSavePricing(pricingDraft);
  if (!res || !res.ok) {
    showToast('保存价格失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  showToast('价格已保存，费用估算将在新请求生效');
  renderUsagePanel();
}

async function saveThresholds() {
  const warn = Number(els.usageWarn.value);
  const danger = Number(els.usageDanger.value);
  if (!Number.isFinite(warn) || !Number.isFinite(danger) || warn <= 0 || danger <= 0 || warn > 50 || danger >= warn) {
    showToast('阈值无效：需 0 < 严重不足 < 警告 ≤ 50');
    return;
  }
  state.usageThresholds = { warn, danger };
  await ipc.saveSettings({ usageThresholds: { warn, danger } });
  showToast('阈值已保存');
}

async function fillFilters(byModel) {
  const provSel = els.usageProvider;
  const modelSel = els.usageModel;
  const providers = await ipc.usageProviders();
  provSel.innerHTML = '';
  provSel.appendChild(new Option('全部供应商', ''));
  for (const p of providers || []) {
    provSel.appendChild(new Option(p.name || p.id, p.id));
  }
  provSel.value = filters.provider || '';
  modelSel.innerHTML = '';
  const models = new Set(byModel.map((m) => m.key).filter((k) => k && k !== '(unknown)'));
  modelSel.appendChild(new Option('全部模型', ''));
  for (const m of models) modelSel.appendChild(new Option(m, m));
  modelSel.value = filters.model || '';
}

export async function renderUsagePanel() {
  try {
    const [data, quotaView, history, pricing] = await Promise.all([
      ipc.usageQuery({ range: filters.range, provider: filters.provider, model: filters.model }),
      ipc.usageQuota(),
      ipc.usageHistory({ range: filters.range, provider: filters.provider, model: filters.model, limit: 20 }),
      ipc.usagePricing()
    ]);
    pricingDraft = pricing && typeof pricing === 'object' ? pricing : {};
    await fillFilters(data ? data.byModel : []);
    renderOverview(data && data.summary);
    renderChart(data ? data.daily : []);
    renderTokenCards(data && data.summary);
    renderRequests(data && data.summary);
    renderTools(data && data.toolStats, quotaView);
    renderCost(data && data.summary, data ? data.byModel : [], data ? data.byProvider : []);
    renderRankings(data ? data.byModel : [], data ? data.byProvider : []);
    renderHistory(history);
    renderPricing(data ? data.byModel : []);
    els.usageWarn.value = state.usageThresholds.warn;
    els.usageDanger.value = state.usageThresholds.danger;
    els.usageUpdated.textContent = '更新于 ' + fmtTime(Date.now());
  } catch (err) {
    els.usageOverview.innerHTML = '';
    const note = document.createElement('div');
    note.className = 'usage-empty';
    note.textContent = '统计数据加载失败：' + ((err && err.message) || err);
    els.usageOverview.appendChild(note);
  }
}

export function initUsagePanel() {
  if (bound) return;
  bound = true;
  els.usageRange.addEventListener('change', () => {
    filters.range = els.usageRange.value;
    renderUsagePanel();
  });
  els.usageProvider.addEventListener('change', () => {
    filters.provider = els.usageProvider.value;
    renderUsagePanel();
  });
  els.usageModel.addEventListener('change', () => {
    filters.model = els.usageModel.value;
    renderUsagePanel();
  });
  els.usageReload.addEventListener('click', renderUsagePanel);
  els.usagePricingSave.addEventListener('click', savePricing);
  els.usageThresholdsSave.addEventListener('click', saveThresholds);
}
