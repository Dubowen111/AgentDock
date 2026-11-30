const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { shell, dialog, BrowserWindow } = require('electron');
const { attachmentDir } = require('./settings');

const FILE_IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon' };

let driveMaskCache = { mask: 0, time: 0 };

function hiddenDriveMask() {
  if (Date.now() - driveMaskCache.time < 5000) return driveMaskCache.mask;
  let mask = 0;
  for (const hive of ['HKCU', 'HKLM']) {
    try {
      const out = execFileSync('reg.exe', ['query', hive + '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer', '/v', 'NoDrives'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      const m = out.match(/NoDrives\s+REG_DWORD\s+0x([0-9a-f]+)/i);
      if (m) mask |= parseInt(m[1], 16);
    } catch (err) {}
  }
  driveMaskCache = { mask, time: Date.now() };
  return mask;
}

function listDir(target) {
  let current = process.cwd();
  try {
    if (target && fs.statSync(target).isDirectory()) current = path.resolve(target);
  } catch (err) {}
  const drives = [];
  const hidden = hiddenDriveMask();
  for (let c = 65; c <= 90; c++) {
    const d = String.fromCharCode(c) + ':\\';
    try {
      if (fs.existsSync(d) && !(hidden & (1 << (c - 65)))) drives.push(d);
    } catch (err) {}
  }
  let parent = null;
  try {
    const p = path.dirname(current);
    if (p && p !== current) parent = p;
  } catch (err) {}
  let dirs = [];
  try {
    dirs = fs
      .readdirSync(current, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => ({ name: e.name, path: path.join(current, e.name) }));
  } catch (err) {}
  dirs.sort((a, b) => {
    const da = a.name.startsWith('.') ? 1 : 0;
    const db = b.name.startsWith('.') ? 1 : 0;
    return da - db || a.name.localeCompare(b.name);
  });
  let files = [];
  try {
    files = fs
      .readdirSync(current, { withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => {
        const full = path.join(current, e.name);
        let mtime = 0;
        try {
          mtime = fs.statSync(full).mtimeMs;
        } catch (err) {}
        return { name: e.name, path: full, mtime };
      });
  } catch (err) {}
  files.sort((a, b) => b.mtime - a.mtime || a.name.localeCompare(b.name));
  return { path: current, parent, dirs, drives, files };
}

function createDir(target, name) {
  let parent = null;
  try {
    if (target && fs.statSync(target).isDirectory()) parent = path.resolve(target);
  } catch (err) {}
  if (!parent) return { ok: false, error: '目录不存在' };
  let base = String(name || '').trim() || '新建文件夹';
  if (/[\\/:*?"<>|]/.test(base)) return { ok: false, error: '名称不能包含 \\ / : * ? " < > |' };
  let candidate = path.join(parent, base);
  let index = 2;
  while (fs.existsSync(candidate)) candidate = path.join(parent, base + ' (' + index++ + ')');
  try {
    fs.mkdirSync(candidate);
    return { ok: true, path: candidate, name: path.basename(candidate) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function createFile(target, name) {
  let parent = null;
  try {
    if (target && fs.statSync(target).isDirectory()) parent = path.resolve(target);
  } catch (err) {}
  if (!parent) return { ok: false, error: '目录不存在' };
  let base = String(name || '').trim() || '新建文件.txt';
  if (/[\\/:*?"<>|]/.test(base)) return { ok: false, error: '名称不能包含 \\ / : * ? " < > |' };
  if (!path.extname(base)) base += '.txt';
  const candidate = path.join(parent, base);
  try {
    if (fs.existsSync(candidate)) return { ok: false, error: '同名文件已存在' };
    fs.writeFileSync(candidate, '');
    return { ok: true, path: candidate, name: path.basename(candidate) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function readFile(target) {
  try {
    const stat = fs.statSync(target);
    if (!stat.isFile()) return { ok: false, error: '不是文件' };
    const ext = path.extname(target).slice(1).toLowerCase();
    if (FILE_IMAGE_MIME[ext]) {
      return { ok: true, kind: 'image', mime: FILE_IMAGE_MIME[ext], data: fs.readFileSync(target).toString('base64') };
    }
    if (stat.size > 5 * 1024 * 1024) return { ok: false, error: '文件过大（超过 5MB）' };
    return { ok: true, kind: 'text', data: fs.readFileSync(target, 'utf8') };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function writeFile(target, data) {
  try {
    fs.writeFileSync(target, String(data || ''), 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function renameFile(target, name) {
  const clean = String(name || '').trim();
  if (!clean || /[\\/:*?"<>|]/.test(clean) || clean === '.' || clean === '..') return { ok: false, error: '名称无效' };
  try {
    const dest = path.join(path.dirname(target), clean);
    if (dest === target) return { ok: true, path: target };
    if (fs.existsSync(dest)) return { ok: false, error: '同名文件已存在' };
    fs.renameSync(target, dest);
    return { ok: true, path: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function deleteFile(target) {
  try {
    await shell.trashItem(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function pickDirectory() {
  const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  const res = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
  return res.canceled || !res.filePaths.length ? '' : res.filePaths[0];
}

function savePng(target, dataUrl) {
  try {
    const dir = path.dirname(target);
    const base = path.basename(target, path.extname(target));
    let dest = path.join(dir, base + '_批注.png');
    let n = 1;
    while (fs.existsSync(dest)) dest = path.join(dir, base + '_批注' + n++ + '.png');
    fs.writeFileSync(dest, Buffer.from(String(dataUrl).split(',')[1] || '', 'base64'));
    return { ok: true, path: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function probePath(target) {
  try {
    const p = String(target || '').trim();
    if (!p) return { ok: false, exists: false };
    const st = fs.statSync(p);
    const isImage = !st.isDirectory() && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(p);
    return { ok: true, exists: true, isDir: st.isDirectory(), isImage };
  } catch (err) {
    return { ok: false, exists: false };
  }
}

function saveAttachment(payload) {
  const dir = attachmentDir();
  const ext = path.extname(payload.name || '') || '.png';
  const dest = path.join(dir, 'img-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + ext);
  fs.writeFileSync(dest, Buffer.from(payload.data));
  return dest;
}

function copyAttachment(srcPath) {
  const dir = attachmentDir();
  const base = path.basename(srcPath);
  let dest = path.join(dir, base);
  if (fs.existsSync(dest)) dest = path.join(dir, Date.now() + '-' + base);
  fs.copyFileSync(srcPath, dest);
  return dest;
}

module.exports = {
  listDir,
  createDir,
  createFile,
  readFile,
  writeFile,
  renameFile,
  deleteFile,
  pickDirectory,
  savePng,
  probePath,
  saveAttachment,
  copyAttachment
};
