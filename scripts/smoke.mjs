import process from 'node:process';

const port = process.env.CDP_PORT || process.argv[2] || '9333';
const base = `http://127.0.0.1:${port}`;

const list = await (await fetch(base + '/json/list')).json();
const page = list.find((p) => p.type === 'page' && /index\.html/.test(p.url)) || list.find((p) => p.type === 'page');
if (!page) {
  console.error(`FAIL: no page on CDP ${port}`);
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

const expr = `(async () => {
  const api = window.api;
  const out = {};
  out.title = document.title;
  out.titlebar = (document.querySelector('#titlebar-title') || {}).textContent || '';
  out.api = !!api;
  out.apiCount = api ? Object.keys(api).length : 0;
  const need = ['loadSettings', 'historyList', 'listModels', 'listSkills', 'quickCommands', 'listDir', 'readFile'];
  out.apiMethods = !!api && need.every((k) => typeof api[k] === 'function');
  const safe = async (fn) => { try { return { ok: true, value: await fn() }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; } };
  const settings = await safe(() => api.loadSettings());
  out.settings = settings.ok && settings.value && typeof settings.value === 'object';
  const history = await safe(() => api.historyList());
  out.history = history.ok && history.value && Array.isArray(history.value.sessions);
  const models = await safe(() => api.listModels());
  out.models = models.ok && models.value && Array.isArray(models.value.models);
  const skills = await safe(() => api.listSkills());
  out.skills = skills.ok && Array.isArray(skills.value);
  const quick = await safe(() => api.quickCommands());
  out.quick = quick.ok && Array.isArray(quick.value);
  const dir = await safe(() => api.listDir('C:/'));
  out.dir = dir.ok && dir.value && Array.isArray(dir.value.dirs) && Array.isArray(dir.value.files);
  const self = decodeURIComponent(new URL(location.href).pathname).replace(/^\\//, '');
  const file = await safe(() => api.readFile(self));
  out.readFile = file.ok && file.value && file.value.ok && file.value.kind === 'text';
  const sels = ['#titlebar', '#browse-list', '#global-history', '#current-history', '#tabs', '#terminals', '#prompt', '#quickbar', '#composer'];
  out.missingDom = sels.filter((s) => !document.querySelector(s));
  return out;
})()`;

const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
const value = (r.result && r.result.result && r.result.result.value) || null;

const checks = [];
const push = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });
push('page title', !!value && value.title === 'AgentDock', value && value.title);
push('titlebar text', !!value && value.titlebar.trim() === 'AgentDock', value && value.titlebar);
push('window.api', !!value && value.api);
push('api method count', !!value && value.apiCount >= 50, value && value.apiCount);
push('api methods', !!value && value.apiMethods);
push('settings load', !!value && value.settings);
push('history list', !!value && value.history);
push('models list', !!value && value.models);
push('skills list', !!value && value.skills);
push('quick commands', !!value && value.quick);
push('listDir C:/', !!value && value.dir);
push('readFile index.html', !!value && value.readFile);
push('key DOM', !!value && value.missingDom.length === 0, value && value.missingDom);
push('no page exceptions', exceptions.length === 0, exceptions);

const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ pass: failed.length === 0, checks }, null, 2));
ws.close();
process.exit(failed.length ? 1 : 0);
