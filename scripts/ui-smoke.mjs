import process from 'node:process';

const port = process.env.CDP_PORT || process.argv[2] || '9333';
const base = `http://127.0.0.1:${port}`;

const list = await (await fetch(base + '/json/list')).json();
const page = list.find((p) => p.type === 'page' && /index\.html/.test(p.url));
if (!page) {
  console.error(`FAIL: no index.html page on CDP ${port}`);
  process.exit(1);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const exceptions = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    exceptions.push((d && (d.text || (d.exception && d.exception.description))) || 'exception');
  }
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const i = ++id;
    pending.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

await send('Runtime.enable');

const js = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  const ex = r.result && r.result.exceptionDetails;
  if (ex) {
    return { __exception: (ex.text || '') + ' ' + ((ex.exception && ex.exception.description) || '') };
  }
  return r.result && r.result.result ? r.result.result.value : undefined;
};

const checks = [];
const push = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });

const origin = await js(`(async () => {
  const s = await window.api.loadSettings();
  const css = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
  return {
    settings: {
      histLeft: s.histLeft,
      chatLeft: s.chatLeft,
      histSplit: s.histSplit,
      chatSplit: s.chatSplit,
      currentHeight: s.currentHeight,
      inputHeight: s.inputHeight
    },
    css: { histLeft: css('--hist-left'), chatLeft: css('--chat-left'), histSplit: css('--hist-split'), chatSplit: css('--chat-split') }
  };
})()`);
push('读取原始布局', origin && !origin.__exception && origin.css, origin);

const initial = await js(`(() => ({
  tabs: document.querySelectorAll('#tabs .tab').length,
  welcome: !!document.querySelector('.welcome-page'),
  welcomeVisible: !!document.querySelector('.welcome-page') && document.querySelector('.welcome-page').closest('.term-pane').style.display !== 'none',
  historyRows: document.querySelectorAll('#global-history .session-item').length,
  quickItems: document.querySelectorAll('#quickbar .quick').length,
  poemCard: !!document.querySelector('.poem-card-vertical')
}))()`);
push('初始欢迎页', initial && initial.tabs === 0 && initial.welcome && initial.welcomeVisible, initial);
push('历史列表已加载', initial && initial.historyRows > 0, initial && initial.historyRows);
push('快捷指令已渲染', initial && initial.quickItems > 0, initial && initial.quickItems);
push('诗词卡片已渲染', initial && initial.poemCard, initial && initial.poemCard);

const tab1 = await js(`(() => {
  document.getElementById('new-tab').click();
  const welcome = document.querySelector('.welcome-page');
  return {
    tabs: document.querySelectorAll('#tabs .tab').length,
    active: document.querySelectorAll('#tabs .tab.active').length,
    welcomeHidden: !!welcome && welcome.closest('.term-pane').style.display === 'none',
    chatOpen: document.body.classList.contains('chat-open')
  };
})()`);
push('新建标签', tab1 && tab1.tabs === 1 && tab1.active === 1 && tab1.welcomeHidden && tab1.chatOpen, tab1);

const tab2 = await js(`(() => {
  document.getElementById('new-tab').click();
  const before = document.querySelectorAll('#tabs .tab');
  const total = before.length;
  before[0].click();
  const fresh = document.querySelectorAll('#tabs .tab');
  return {
    tabs: total,
    activeIndex: Array.from(fresh).findIndex((t) => t.classList.contains('active')),
    visiblePanes: Array.from(document.querySelectorAll('#terminals .term-pane')).filter((p) => p.style.display !== 'none').length
  };
})()`);
push('标签切换', tab2 && tab2.tabs === 2 && tab2.activeIndex === 0 && tab2.visiblePanes === 1, tab2);

const prompt = await js(`(() => {
  const el = document.getElementById('prompt');
  el.focus();
  document.execCommand('insertText', false, '交互冒烟');
  const text = el.textContent;
  document.getElementById('clear-btn').click();
  return { text, cleared: el.textContent === '', focused: document.activeElement === el };
})()`);
push('输入区插入与清空', prompt && prompt.text.includes('交互冒烟') && prompt.cleared, prompt);

const historyOpen = await js(`(async () => {
  const li = document.querySelector('#global-history .session-item');
  if (!li) return { skip: true };
  const before = document.querySelectorAll('#tabs .tab').length;
  li.click();
  await new Promise((r) => setTimeout(r, 1200));
  const active = document.querySelector('#tabs .tab.active');
  const pane = Array.from(document.querySelectorAll('#terminals .term-pane')).find((p) => p.style.display !== 'none' && p.querySelector('.chat-log'));
  return {
    added: document.querySelectorAll('#tabs .tab').length - before,
    hasTitle: !!active && active.textContent.trim().length > 1,
    logNodes: pane ? pane.querySelectorAll('.chat-log > *').length : 0,
    activeVisible: !!pane
  };
})()`);
push('点击历史打开会话', historyOpen && (historyOpen.skip || (historyOpen.added === 1 && historyOpen.hasTitle && historyOpen.logNodes > 0 && historyOpen.activeVisible)), historyOpen);

await js(`(() => { const close = document.querySelector('#tabs .tab.active .tab-close'); if (close) close.click(); return document.querySelectorAll('#tabs .tab').length; })()`);

const search = await js(`(() => {
  const input = document.getElementById('global-search');
  input.value = 'zzzzzz';
  input.dispatchEvent(new Event('input'));
  const filtered = document.querySelectorAll('#global-history .session-item').length;
  input.value = '';
  input.dispatchEvent(new Event('input'));
  return { filtered, restored: document.querySelectorAll('#global-history .session-item').length };
})()`);
push('历史搜索过滤', search && search.filtered === 0 && search.restored > 0, search);

const settings = await js(`(async () => {
  document.getElementById('settings-btn').click();
  await new Promise((r) => setTimeout(r, 300));
  const modal = document.getElementById('settings-modal');
  const opened = !modal.classList.contains('hidden');
  const t0 = performance.now();
  document.querySelector('.settings-tab[data-tab="appearance"]').click();
  const buildMs = Math.round(performance.now() - t0);
  const rows = document.querySelectorAll('#appearance-list .appearance-row').length;
  const tokens = window.Theme.TOKENS.length;
  const input = document.getElementById('appearance-search');
  input.value = '背景';
  input.dispatchEvent(new Event('input'));
  const filtered = document.querySelectorAll('#appearance-list .appearance-row:not(.hidden)').length;
  input.value = '';
  input.dispatchEvent(new Event('input'));
  const panels = {};
  for (const name of ['quick', 'perf', 'path']) {
    document.querySelector('.settings-tab[data-tab="' + name + '"]').click();
    panels[name] = !document.getElementById('settings-' + name).classList.contains('hidden');
  }
  document.getElementById('settings-close').click();
  return { opened, closed: modal.classList.contains('hidden'), rows, tokens, filtered, buildMs, panels };
})()`);
push('设置弹窗打开关闭', settings && settings.opened && settings.closed, settings);
push('外观令牌行数', settings && settings.rows === settings.tokens && settings.rows > 0, settings && { rows: settings.rows, tokens: settings.tokens, buildMs: settings.buildMs });
push('外观搜索过滤', settings && settings.filtered > 0 && settings.filtered < settings.rows, settings && settings.filtered);
push('设置页签切换', settings && settings.panels && settings.panels.quick && settings.panels.perf && settings.panels.path, settings && settings.panels);

const modelMenu = await js(`(async () => {
  document.body.click();
  document.getElementById('model-chip').click();
  await new Promise((r) => setTimeout(r, 500));
  const menu = document.getElementById('ctx-menu');
  const open = !menu.classList.contains('hidden');
  const items = menu.querySelectorAll('button').length;
  document.body.click();
  return { open, items, closed: menu.classList.contains('hidden') };
})()`);
push('模型菜单', modelMenu && modelMenu.open && modelMenu.items > 0 && modelMenu.closed, modelMenu);

const skillMenu = await js(`(async () => {
  document.body.click();
  document.getElementById('skill-btn').click();
  await new Promise((r) => setTimeout(r, 500));
  const menu = document.getElementById('ctx-menu');
  const open = !menu.classList.contains('hidden');
  const items = menu.querySelectorAll('button').length;
  document.body.click();
  return { open, items, closed: menu.classList.contains('hidden') };
})()`);
push('技能菜单', skillMenu && skillMenu.open && skillMenu.items > 0 && skillMenu.closed, skillMenu);

const drag = await js(`(async () => {
  const css = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hist-left')) || 0;
  const dragBy = (delta) => {
    const el = document.getElementById('resizer-browse');
    const rect = el.getBoundingClientRect();
    const x = rect.left + 2;
    const y = rect.top + 10;
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: x, clientY: y }));
    window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x + delta, clientY: y }));
    window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: x + delta, clientY: y }));
  };
  const before = css();
  dragBy(24);
  await new Promise((r) => setTimeout(r, 400));
  const mid = css();
  const saved = await window.api.loadSettings();
  dragBy(before - mid);
  await new Promise((r) => setTimeout(r, 400));
  const after = css();
  const savedAfter = await window.api.loadSettings();
  await window.api.saveSettings(${JSON.stringify(origin.settings)});
  return {
    before,
    mid,
    after,
    changed: mid !== before,
    persisted: saved.histLeft === Math.round(mid),
    restored: Math.abs(after - before) <= 1,
    restoredSaved: savedAfter.histLeft === Math.round(after)
  };
})()`);
push('拖拽分栏', drag && drag.changed, drag);
push('拖拽结果持久化', drag && drag.persisted, drag);
push('拖拽后还原', drag && drag.restored && drag.restoredSaved && Math.abs(drag.after - drag.before) <= 1, drag);

const cleanup = await js(`(() => {
  let guard = 20;
  while (document.querySelector('#tabs .tab') && guard-- > 0) {
    document.querySelector('#tabs .tab .tab-close').click();
  }
  const welcome = document.querySelector('.welcome-page');
  return {
    tabs: document.querySelectorAll('#tabs .tab').length,
    welcomeVisible: !!welcome && welcome.closest('.term-pane').style.display !== 'none',
    histLeft: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hist-left')) || 0
  };
})()`);
push('测试后还原', cleanup && cleanup.tabs === 0 && cleanup.welcomeVisible && Math.abs(cleanup.histLeft - origin.css.histLeft) <= 1, cleanup);
push('无页面异常', exceptions.length === 0, exceptions);

const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ pass: failed.length === 0, checks }, null, 2));
ws.close();
process.exit(failed.length ? 1 : 0);
