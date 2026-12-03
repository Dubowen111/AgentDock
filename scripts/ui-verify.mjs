import fs from 'node:fs';

export async function withPage(port, run) {
  const base = 'http://127.0.0.1:' + port;
  const targets = await (await fetch(base + '/json')).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('CDP ' + port + ' 上没有 page 目标');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = () => rej(new Error('CDP 连接失败，实例可能未启动'));
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const send = (method, params = {}) => {
    const mid = ++id;
    ws.send(JSON.stringify({ id: mid, method, params }));
    return new Promise((res) => pending.set(mid, res));
  };
  const ctx = {
    send,
    js: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
      return r.result && r.result.result ? r.result.result.value : undefined;
    },
    screenshot: async (file, clip) => {
      const params = { format: 'png' };
      if (clip) params.clip = clip;
      const r = await send('Page.captureScreenshot', params);
      if (!r.result || !r.result.data) throw new Error('截图失败');
      fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
      return file;
    },
    mouse: async (x, y) => {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
  try {
    await run(ctx);
  } finally {
    ws.close();
  }
}

export function check(name, ok, detail) {
  return { name, ok: !!ok, detail: detail === undefined ? '' : String(detail) };
}

export function report(results) {
  console.log(results.map((r) => (r.ok ? 'PASS' : 'FAIL') + ' | ' + r.name + (r.detail ? ' | ' + r.detail : '')).join('\n'));
  return results.some((r) => !r.ok) ? 1 : 0;
}
