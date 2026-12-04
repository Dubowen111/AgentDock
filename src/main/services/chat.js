const { spawn } = require('child_process');
const crypto = require('crypto');
const { sendToRenderer } = require('../state');
const launcher = require('./launcher');
const { readSettings } = require('./settings');
const usage = require('./usage/tracker');

const chatProcs = new Map();

const CHAT_FATAL_RE = /套餐|订阅|subscription|plan does not support|not included in your (plan|subscription)|invalid api key|unauthorized|authentication (failed|error)|rate limit|usage limit|model (not found|does not exist|is not supported)/i;

function chatSendTo(id, payload) {
  sendToRenderer('chat:event', Object.assign({ id }, payload));
}

function chatKillProc(entry) {
  clearTimeout(entry.interruptTimer);
  entry.interruptTimer = null;
  entry.interruptPending = false;
  entry.awaitingResult = false;
  const proc = entry.proc;
  entry.proc = null;
  if (proc) {
    proc.intentional = true;
    try {
      proc.stdin.end();
    } catch (err) {}
    try {
      proc.kill();
    } catch (err) {}
  }
}

function chatSpawn(entry, resumeId) {
  chatKillProc(entry);
  entry.buf = '';
  entry.stderrBuf = '';
  const cli = launcher.findClaude();
  if (!cli) return { ok: false, error: '未找到 claude 可执行文件' };
  const args = [
    '-p',
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--include-partial-messages',
    '--verbose',
    '--permission-mode', 'auto'
  ];
  if (resumeId) {
    args.push('--resume', resumeId);
  } else {
    entry.sessionId = crypto.randomUUID();
    args.push('--session-id', entry.sessionId);
  }
  const autocompact = String(readSettings().chatAutocompact || 'auto');
  if (/^\d+$/.test(autocompact)) args.push('--autocompact', autocompact);
  const proc = spawn(cli, args, { cwd: entry.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  entry.proc = proc;
  proc.stdout.on('data', (d) => {
    entry.buf += d.toString('utf8');
    let i;
    while ((i = entry.buf.indexOf('\n')) >= 0) {
      const line = entry.buf.slice(0, i).trim();
      entry.buf = entry.buf.slice(i + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch (err) {
        continue;
      }
      if (msg.type === 'system' && msg.subtype === 'init' && msg.session_id) {
        entry.sessionId = msg.session_id;
      }
      if (msg.type === 'assistant' && msg.message && Array.isArray(msg.message.content)) {
        for (const b of msg.message.content) {
          if (b && b.type === 'tool_use') usage.onToolUse(entry, b, msg.parent_tool_use_id);
        }
      }
      if (msg.type === 'user' && msg.message && Array.isArray(msg.message.content)) {
        for (const b of msg.message.content) {
          if (b && b.type === 'tool_result') usage.onToolResult(entry, b, msg.parent_tool_use_id);
        }
      }
      if (msg.type === 'result') {
        entry.awaitingResult = false;
        if (entry.interruptPending) {
          entry.interruptPending = false;
          clearTimeout(entry.interruptTimer);
          entry.interruptTimer = null;
        }
        usage.onResult(entry, msg);
      }
      chatSendTo(entry.id, { kind: 'msg', data: msg });
    }
  });
  proc.stderr.on('data', (d) => {
    entry.stderrBuf = ((entry.stderrBuf || '') + d.toString('utf8')).slice(-4000);
    if (entry.awaitingResult && CHAT_FATAL_RE.test(entry.stderrBuf)) {
      entry.awaitingResult = false;
      const proc = entry.proc;
      entry.proc = null;
      if (proc) {
        proc.intentional = true;
        try {
          proc.kill();
        } catch (err) {}
      }
      usage.onFatal(entry, entry.stderrBuf.trim().slice(-1200));
      chatSendTo(entry.id, { kind: 'fatal', text: entry.stderrBuf.trim().slice(-1200) });
      return;
    }
    chatSendTo(entry.id, { kind: 'stderr', text: d.toString('utf8') });
  });
  proc.on('error', (err) => {
    entry.proc = null;
    usage.onExit(entry, 'spawn', false);
    chatSendTo(entry.id, { kind: 'error', message: err.message });
  });
  proc.on('exit', (code) => {
    if (entry.proc === proc) entry.proc = null;
    usage.onExit(entry, code, !!proc.intentional);
    chatSendTo(entry.id, { kind: 'exit', code, silent: !!proc.intentional });
  });
  return null;
}

function send(payload) {
  const id = Number(payload && payload.id);
  const text = String((payload && payload.text) || '').trim();
  if (!id || !text) return { ok: false, error: '空消息' };
  let entry = chatProcs.get(id);
  if (!entry) {
    entry = {
      id,
      cwd: (payload && payload.cwd) || process.cwd(),
      sessionId: (payload && payload.sessionId) || null,
      proc: null,
      buf: '',
      interruptTimer: null,
      interruptPending: false,
      stderrBuf: '',
      awaitingResult: false
    };
    chatProcs.set(id, entry);
  }
  if (!entry.proc) {
    const err = chatSpawn(entry, entry.sessionId);
    if (err) return err;
  }
  const line = JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } });
  try {
    entry.proc.stdin.write(line + '\n');
  } catch (err) {
    return { ok: false, error: err.message };
  }
  entry.awaitingResult = true;
  usage.onRequestBegin(entry);
  return { ok: true, sessionId: entry.sessionId };
}

function interrupt(id) {
  const entry = chatProcs.get(Number(id));
  if (!entry || !entry.proc) return { ok: false };
  usage.onInterrupt(entry);
  entry.interruptPending = true;
  try {
    entry.proc.stdin.write(JSON.stringify({
      type: 'control_request',
      request_id: 'int_' + Date.now(),
      request: { subtype: 'interrupt' }
    }) + '\n');
  } catch (err) {}
  clearTimeout(entry.interruptTimer);
  entry.interruptTimer = setTimeout(() => {
    entry.interruptTimer = null;
    entry.interruptPending = false;
    chatKillProc(entry);
    chatSendTo(entry.id, { kind: 'interrupted', killed: true });
  }, 3000);
  return { ok: true };
}

function close(id) {
  const entry = chatProcs.get(Number(id));
  if (!entry) return;
  chatKillProc(entry);
  chatProcs.delete(Number(id));
}

function killAll() {
  for (const entry of chatProcs.values()) chatKillProc(entry);
  chatProcs.clear();
}

module.exports = { send, interrupt, close, killAll };
