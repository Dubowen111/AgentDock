const { spawn } = require('child_process');
const launcher = require('./launcher');

const TIMEOUT_MS = 120000;

const CLI_COMMANDS = new Set(['plugin', 'mcp']);

const BUILTIN_NAMES = new Set([
  '/clear', '/compact', '/model', '/init', '/help', '/config', '/review', '/memory',
  '/agents', '/mcp', '/permissions', '/resume', '/export', '/cost', '/doctor',
  '/status', '/vim', '/login', '/logout', '/bug', '/plugin'
]);

const LOCAL_TIPS = {
  '/login': '「/login」需要交互式终端，AgentDock 无法执行。请在系统终端运行 claude 后执行 /login 登录。',
  '/logout': '「/logout」需要交互式终端，AgentDock 无法执行。请在系统终端运行 claude 后执行 /logout。',
  '/model': '「/model」仅限交互式终端。AgentDock 请用输入框左侧的模型选择器切换模型。',
  '/config': '「/config」仅限交互式终端。AgentDock 请用窗口右上角的设置面板。',
  '/cost': '「/cost」仅限交互式终端。AgentDock 请打开设置页的用量统计中心查看用量与费用。',
  '/compact': '「/compact」暂不支持在 AgentDock 中执行，如需压缩上下文请在系统终端的 claude 中使用。',
  '/resume': '「/resume」仅限交互式终端。AgentDock 的会话记录会自动保留，可在历史会话入口恢复。'
};

const PLUGIN_USAGE = [
  '用法：/plugin <子命令>',
  '  marketplace add <仓库>      添加插件市场（GitHub 仓库/URL/路径）',
  '  marketplace list            列出已配置的插件市场',
  '  marketplace remove <名称>   移除插件市场',
  '  marketplace update [名称]   更新插件市场',
  '  enable <插件>               启用插件',
  '  disable [插件]              禁用插件'
];

const MCP_USAGE = [
  '用法：/mcp <子命令>',
  '  add <名称> <命令> [参数...]   添加 MCP 服务器',
  '  list                          列出 MCP 服务器',
  '  remove <名称>                 移除 MCP 服务器'
];

function tokenize(s) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(s))) out.push(m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : m[3]));
  return out;
}

function execCli(cmd, rest, cwd) {
  return new Promise((resolve) => {
    const cli = launcher.findClaude();
    if (!cli) return resolve({ handled: true, output: '未找到 claude 可执行文件' });
    const args = [cmd, ...tokenize(rest)];
    const proc = spawn(cli, args, {
      cwd: cwd || process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    let out = '';
    let err = '';
    let done = false;
    const finish = (output) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ handled: true, output });
    };
    const timer = setTimeout(() => {
      proc.intentional = true;
      try { proc.kill(); } catch (err) {}
      finish('执行超时（' + (TIMEOUT_MS / 1000) + ' 秒），已终止。');
    }, TIMEOUT_MS);
    proc.stdout.on('data', (d) => { out += d.toString('utf8'); });
    proc.stderr.on('data', (d) => { err += d.toString('utf8'); });
    proc.on('error', (e) => finish('执行失败：' + e.message));
    proc.on('exit', (code) => {
      if (code === 0) {
        finish((out || err || '(无输出)').trim());
      } else {
        const body = (err || out || '(无输出)').trim();
        finish('执行失败（退出码 ' + code + '）：\n' + body);
      }
    });
  });
}

function run(payload) {
  const text = String((payload && payload.text) || '').trim();
  if (!text.startsWith('/')) return Promise.resolve({ handled: false });
  const m = text.match(/^\/([A-Za-z0-9_.:-]+)([\s\S]*)$/);
  if (!m) return Promise.resolve({ handled: false });
  const name = '/' + m[1];
  const rest = (m[2] || '').trim();
  if (!BUILTIN_NAMES.has(name)) return Promise.resolve({ handled: false });
  if (name === '/plugin' || name === '/mcp') {
    if (!rest) return Promise.resolve({ handled: true, output: (name === '/plugin' ? PLUGIN_USAGE : MCP_USAGE).join('\n') });
    return execCli(name.slice(1), rest, payload && payload.cwd);
  }
  const tip = LOCAL_TIPS[name] || '「' + name + '」是交互式终端专用命令，AgentDock 的会话无法执行；如需使用请在系统终端运行 claude。';
  return Promise.resolve({ handled: true, output: tip });
}

module.exports = { run };
