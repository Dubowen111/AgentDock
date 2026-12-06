const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { shell, app } = require('electron');
const { psQuote } = require('../util/ps');

function findClaude() {
  const home = os.homedir();
  const fixed = [
    'C:/Program Files/nodejs/node_modules/@anthropic-ai/claude-code/bin/claude.exe',
    path.join(home, '.local', 'bin', 'claude.exe'),
    path.join(home, '.local', 'bin', 'claude.cmd'),
    path.join(home, 'AppData', 'Local', 'Programs', 'claude', 'claude.exe')
  ];
  for (const p of fixed) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (err) {}
  }
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const names = ['claude.exe', 'claude.cmd', 'claude.bat', 'claude'];
  for (const dir of dirs) {
    for (const name of names) {
      const p = path.join(dir, name);
      try {
        if (fs.existsSync(p)) return p;
      } catch (err) {}
    }
  }
  return null;
}

function ideaExe() {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const p = path.join(dir, 'idea64.exe');
    try {
      if (fs.existsSync(p)) return p;
    } catch (err) {}
  }
  const local = process.env.LOCALAPPDATA || '';
  const roots = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'JetBrains'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'JetBrains'),
    path.join(local, 'Programs'),
    path.join(local, 'JetBrains', 'Toolbox', 'apps')
  ];
  const found = [];
  const walk = (dir, depth) => {
    if (depth < 0 || !dir) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      return;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth - 1);
      else if (/^idea64\.exe$/i.test(e.name)) found.push(p);
    }
  };
  for (const root of roots) walk(root, 5);
  found.sort().reverse();
  return found[0] || null;
}

function typoraExe() {
  const candidates = [];
  const desktopDirs = [];
  try {
    desktopDirs.push(app.getPath('desktop'));
  } catch (err) {}
  desktopDirs.push(path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop'));
  for (const dir of desktopDirs) {
    try {
      const target = shell.readShortcutLink(path.join(dir, 'Typora.lnk')).target;
      if (target) candidates.push(target);
    } catch (err) {}
  }
  candidates.push(
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Typora', 'Typora.exe'),
    path.join(process.env.ProgramFiles || '', 'Typora', 'Typora.exe'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'Typora', 'Typora.exe')
  );
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch (err) {}
  }
  return null;
}

function vsCodeExe() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Microsoft VS Code', 'Code.exe'),
    path.join(process.env.ProgramFiles || '', 'Microsoft VS Code', 'Code.exe'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft VS Code', 'Code.exe')
  ];
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch (err) {}
  }
  return null;
}

function openAdmin(target, notify) {
  let dir = null;
  try {
    if (target && fs.statSync(target).isDirectory()) dir = path.resolve(target);
  } catch (err) {}
  if (!dir) return { ok: false, error: '目录不存在' };
  const claude = findClaude();
  const run = claude && claude.toLowerCase().endsWith('.exe') ? '& ' + psQuote(claude) : 'claude';
  const inner = 'Set-Location -LiteralPath ' + psQuote(dir) + '; ' + run;
  const command =
    "Start-Process -WindowStyle Normal -FilePath 'powershell.exe' -ArgumentList '-NoExit','-Command'," +
    psQuote(inner) +
    ' -Verb RunAs';
  try {
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', command], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    child.on('error', (err) => notify('notice', '管理员身份打开失败: ' + err.message));
    child.on('exit', (code) => {
      if (code !== 0) notify('notice', '管理员身份打开失败（可能已取消授权）' + (stderr.trim() ? ': ' + stderr.trim() : ''));
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function openClaudeWt(target, admin, notify) {
  let dir = null;
  try {
    if (target && fs.statSync(target).isDirectory()) dir = path.resolve(target);
  } catch (err) {}
  if (!dir) return { ok: false, error: '目录不存在' };
  const claude = findClaude();
  const run = claude && claude.toLowerCase().endsWith('.exe') ? '& ' + psQuote(claude) : 'claude';
  if (!admin) {
    try {
      const child = spawn('wt.exe', ['-w', 'new', '-d', dir, 'powershell.exe', '-NoExit', '-Command', run], { detached: true, stdio: 'ignore' });
      child.on('error', (err) => notify('notice', '打开 Windows Terminal 失败: ' + err.message));
      child.unref();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
  const list = ['-w', 'new', '-d', dir, 'powershell.exe', '-NoExit', '-Command', run].map(psQuote).join(',');
  const command = "Start-Process -FilePath 'wt.exe' -ArgumentList @(" + list + ') -Verb RunAs';
  try {
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', command], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    child.on('error', (err) => notify('notice', '管理员身份打开失败: ' + err.message));
    child.on('exit', (code) => {
      if (code !== 0) notify('notice', '管理员身份打开失败（可能已取消授权）' + (stderr.trim() ? ': ' + stderr.trim() : ''));
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function openWith(target, appName, notify) {
  try {
    if (appName === 'explorer') {
      let isDir = false;
      try {
        isDir = fs.statSync(target).isDirectory();
      } catch (err) {}
      if (isDir) {
        const err = await shell.openPath(target);
        if (err) return { ok: false, error: err };
      } else {
        shell.showItemInFolder(target);
      }
      return { ok: true };
    }
    if (appName === 'default') {
      const err = await shell.openPath(target);
      if (err) return { ok: false, error: err };
      return { ok: true };
    }
    if (appName === 'notepad') {
      const child = spawn('notepad.exe', [target], { detached: true, stdio: 'ignore' });
      child.on('error', (err) => notify('notice', '打开记事本失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    if (appName === 'typora') {
      const exe = typoraExe();
      if (!exe) return { ok: false, error: '未找到 Typora' };
      const child = spawn(exe, [target], { detached: true, stdio: 'ignore' });
      child.on('error', (err) => notify('notice', '打开 Typora 失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    if (appName === 'vscode') {
      const isDir = fs.statSync(target).isDirectory();
      const exe = vsCodeExe();
      const arg = isDir ? '.' : '"' + target + '"';
      const opts = { cwd: isDir ? target : path.dirname(target), detached: true, stdio: 'ignore', windowsHide: true };
      const child = exe ? spawn(exe, [target], opts) : spawn('cmd.exe', ['/d', '/s', '/c', 'code ' + arg], opts);
      child.on('error', (err) => notify('notice', '打开 VS Code 失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    if (appName === 'idea') {
      const exe = ideaExe();
      if (!exe) return { ok: false, error: '未找到 IntelliJ IDEA' };
      const child = spawn(exe, [target], { detached: true, stdio: 'ignore', windowsHide: true });
      child.on('error', (err) => notify('notice', '打开 IDEA 失败: ' + err.message));
      child.unref();
      return { ok: true };
    }
    return { ok: false, error: '未知打开方式' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = {
  findClaude,
  ideaExe,
  typoraExe,
  vsCodeExe,
  openAdmin,
  openClaudeWt,
  openWith
};
