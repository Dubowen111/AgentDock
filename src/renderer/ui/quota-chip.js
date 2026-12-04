import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showContextMenu, hideContextMenu } from './context-menu.js';

const WIN_SHORT = { '5 小时': '5h', 每周: '周', 每月: '月' };

let currentView = null;
let todayTokens = null;
let refreshing = false;

function thresholds() {
  const t = state.usageThresholds;
  return {
    warn: Number.isFinite(Number(t && t.warn)) ? Number(t.warn) : 15,
    danger: Number.isFinite(Number(t && t.danger)) ? Number(t.danger) : 5
  };
}

function fmtTokens(n) {
  if (!Number.isFinite(n)) return '--';
  if (n < 10000) return String(Math.round(n));
  return (n / 10000).toFixed(1) + '万';
}

function fmtDuration(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return m + ' 分钟';
  const h = Math.floor(m / 60);
  if (h < 48) return h + ' 小时' + (m % 60 ? ' ' + (m % 60) + ' 分' : '');
  return Math.floor(h / 24) + ' 天 ' + (h % 24) + ' 小时';
}

function fmtReset(ts) {
  if (!ts) return '未知';
  const d = new Date(ts);
  const pad = (v) => String(v).padStart(2, '0');
  const abs = d.getMonth() + 1 + '-' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const diff = ts - Date.now();
  return abs + '（' + (diff <= 0 ? '即将重置' : fmtDuration(diff) + '后') + '）';
}

function fmtAgo(ts) {
  if (!ts) return '从未成功';
  const diff = Date.now() - ts;
  return diff < 60000 ? '刚刚' : fmtDuration(diff) + '前';
}

function fmtMoney(amount, currency) {
  const sym = currency === 'USD' ? '$' : '¥';
  return sym + (Number.isFinite(Number(amount)) ? Number(amount).toFixed(2) : '--');
}

function mainWindow(windows) {
  if (!Array.isArray(windows) || !windows.length) return null;
  return windows.slice().sort((a, b) => {
    const ra = a && a.remainingPercent != null ? a.remainingPercent : 999;
    const rb = b && b.remainingPercent != null ? b.remainingPercent : 999;
    return ra - rb;
  })[0];
}

function applyThreshold(el, remainingPercent) {
  el.classList.remove('warn', 'danger');
  if (remainingPercent == null) return;
  const th = thresholds();
  if (remainingPercent <= th.danger) el.classList.add('danger');
  else if (remainingPercent <= th.warn) el.classList.add('warn');
}

function renderChip() {
  const chip = els.quotaChip;
  if (!chip) return;
  chip.classList.remove('warn', 'danger');
  let text = '额度…';
  let title = '当前模型额度';
  const v = currentView;
  if (refreshing) {
    text = '查询中…';
  } else if (v && v.lastError && !v.quota) {
    text = '额度查询失败';
    title = v.lastError + '\n（点击查看详情）';
  } else if (v && v.quota) {
    const q = v.quota;
    if (q.status === 'unsupported') {
      text = '今日 ' + fmtTokens(todayTokens == null ? 0 : todayTokens);
      title = (q.error ? q.error + '\n' : '') + '暂不支持额度查询，显示本地统计（点击查看详情）';
    } else if (q.quotaType === 'time-window') {
      const win = mainWindow(q.windows);
      if (win) {
        text = (WIN_SHORT[win.name] || win.name) + ' 剩余 ' + (win.remainingPercent == null ? '--' : win.remainingPercent + '%');
        title = win.name + '窗口 · 重置于 ' + fmtReset(win.resetAt) + '\n（点击查看详情）';
        applyThreshold(chip, win.remainingPercent);
      } else {
        text = '额度已获取';
        title = '（点击查看详情）';
      }
    } else if (q.quotaType === 'balance' && q.balance) {
      text = '余额 ' + fmtMoney(q.balance.amount, q.balance.currency);
      title = '账户余额（点击查看详情）';
    } else if (q.quotaType === 'prepaid' && q.prepaid) {
      text = '剩余 ' + fmtMoney(q.prepaid.remaining, q.prepaid.currency);
      title = '预付费套餐（点击查看详情）';
    } else if (q.quotaType === 'daily-usage' && q.dailyUsage) {
      text = '今日 ' + (q.dailyUsage.currency ? fmtMoney(q.dailyUsage.amount, q.dailyUsage.currency) : fmtTokens(q.dailyUsage.tokens));
      title = '供应商每日用量（点击查看详情）';
    } else {
      text = '额度已获取';
      title = '（点击查看详情）';
    }
  }
  els.quotaChipText.textContent = text;
  chip.title = title;
}

async function loadTodayTokens() {
  try {
    const res = await ipc.usageQuery({ range: 'today' });
    todayTokens = res && res.summary ? res.summary.tokens : 0;
  } catch (err) {
    todayTokens = 0;
  }
}

async function updateView(v) {
  currentView = v;
  const q = v && v.quota;
  if (!q || q.status === 'unsupported' || (v.lastError && !v.quota)) await loadTodayTokens();
  renderChip();
}

async function refreshQuota() {
  if (refreshing) return;
  refreshing = true;
  renderChip();
  try {
    await updateView(await ipc.usageRefreshQuota());
  } catch (err) {}
  refreshing = false;
  renderChip();
}

function detailRow(label, value, cls) {
  const row = document.createElement('div');
  row.className = 'quota-row';
  const name = document.createElement('span');
  name.className = 'quota-row-label';
  name.textContent = label;
  const val = document.createElement('span');
  val.className = 'quota-row-value' + (cls ? ' ' + cls : '');
  val.textContent = value;
  row.append(name, val);
  return row;
}

function buildWindowBlock(win, th) {
  const block = document.createElement('div');
  block.className = 'quota-block';
  const head = document.createElement('div');
  head.className = 'quota-block-head';
  const name = document.createElement('span');
  name.textContent = win.name + '窗口';
  const pct = document.createElement('span');
  const remaining = win.remainingPercent;
  pct.textContent = remaining == null ? '剩余 --%' : '剩余 ' + remaining + '%';
  if (remaining != null) {
    if (remaining <= th.danger) pct.classList.add('danger');
    else if (remaining <= th.warn) pct.classList.add('warn');
  }
  head.append(name, pct);
  block.appendChild(head);
  if (win.usedPercent != null) block.appendChild(detailRow('已使用', win.usedPercent + '%'));
  if (win.resetAt) block.appendChild(detailRow('重置于', fmtReset(win.resetAt)));
  return block;
}

function buildToolQuotaBlock(tq) {
  const block = document.createElement('div');
  block.className = 'quota-block';
  const head = document.createElement('div');
  head.className = 'quota-block-head';
  const name = document.createElement('span');
  name.textContent = tq.name + '工具额度（MCP）';
  const pct = document.createElement('span');
  pct.textContent = tq.remaining != null && tq.total != null ? '剩余 ' + tq.remaining + ' / ' + tq.total : '';
  head.append(name, pct);
  block.appendChild(head);
  block.appendChild(detailRow('已使用', tq.used != null ? String(tq.used) : '--'));
  if (tq.resetAt) block.appendChild(detailRow('重置于', fmtReset(tq.resetAt)));
  if (Array.isArray(tq.details) && tq.details.length) {
    const line = tq.details.map((d) => d.tool + ' ' + d.used).join(' · ');
    block.appendChild(detailRow('明细', line));
  }
  return block;
}

function buildQuotaDetail(v) {
  const box = document.createElement('div');
  box.className = 'quota-detail';
  const q = v && v.quota;
  const head = document.createElement('div');
  head.className = 'quota-head';
  const title = document.createElement('div');
  title.className = 'quota-title';
  title.textContent = q && q.providerName ? q.providerName : (v && v.provider) || '未知供应商';
  if (q && q.plan) title.textContent += ' · ' + q.plan + (q.level ? '（' + q.level + ' 档）' : '');
  head.appendChild(title);
  const sub = [];
  if (v && v.profile) sub.push('配置档 ' + v.profile);
  if (v && v.model) sub.push('模型 ' + v.model);
  if (sub.length) {
    const subEl = document.createElement('div');
    subEl.className = 'quota-sub';
    subEl.textContent = sub.join(' · ');
    head.appendChild(subEl);
  }
  box.appendChild(head);

  const th = thresholds();
  if (v && v.lastError) {
    const err = document.createElement('div');
    err.className = 'quota-error';
    err.textContent = '查询失败：' + v.lastError;
    box.appendChild(err);
  }
  if (q && q.status === 'available') {
    if (Array.isArray(q.windows)) {
      for (const win of q.windows) box.appendChild(buildWindowBlock(win, th));
    }
    if (q.toolQuota) box.appendChild(buildToolQuotaBlock(q.toolQuota));
    if (q.balance) box.appendChild(detailRow('账户余额', fmtMoney(q.balance.amount, q.balance.currency)));
    if (q.prepaid) {
      box.appendChild(detailRow('剩余额度', fmtMoney(q.prepaid.remaining, q.prepaid.currency)));
      if (q.prepaid.total != null) box.appendChild(detailRow('总额度', fmtMoney(q.prepaid.total, q.prepaid.currency)));
      if (q.prepaid.expiresAt) box.appendChild(detailRow('到期时间', fmtReset(q.prepaid.expiresAt)));
    }
  } else if (q && q.status === 'unsupported') {
    const note = document.createElement('div');
    note.className = 'quota-note';
    note.textContent = q.error || '该供应商暂不支持额度查询，以下为本地统计';
    box.appendChild(note);
    box.appendChild(detailRow('今日 Token', fmtTokens(todayTokens == null ? 0 : todayTokens)));
    box.appendChild(detailRow('数据来源', '本地统计（非官方账单）'));
  } else if (!q && v && v.lastError) {
    box.appendChild(detailRow('今日 Token', fmtTokens(todayTokens == null ? 0 : todayTokens)));
    box.appendChild(detailRow('数据来源', '本地统计（额度查询失败）'));
  }

  const foot = document.createElement('div');
  foot.className = 'quota-foot';
  const when = document.createElement('span');
  when.className = 'quota-foot-time';
  when.textContent = '最近成功查询：' + fmtAgo(v && v.lastSuccessAt);
  const btn = document.createElement('button');
  btn.className = 'quota-refresh';
  btn.textContent = refreshing ? '查询中…' : '刷新';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    refreshQuota();
    btn.textContent = '查询中…';
  });
  foot.append(when, btn);
  box.appendChild(foot);
  return box;
}

export function showQuotaDetail() {
  if (!els.ctxMenu.classList.contains('hidden')) {
    hideContextMenu();
    return;
  }
  const items = [{ node: buildQuotaDetail(currentView) }];
  const rect = els.quotaChip.getBoundingClientRect();
  showContextMenu(items, rect.left, rect.top - 4, true, 300);
}

export async function initQuotaChip() {
  if (!els.quotaChip) return;
  els.quotaChip.addEventListener('click', showQuotaDetail);
  ipc.onUsageQuota((v) => {
    updateView(v);
  });
  try {
    await updateView(await ipc.usageQuota());
  } catch (err) {}
}
