import { ipc } from '../ipc.js';
import { getConfig, setEnabled } from './logger.js';

function checkbox() {
  return document.getElementById('logging-enabled');
}

function statusEl() {
  return document.getElementById('logging-status');
}

export async function refreshLogPanel() {
  const box = checkbox();
  if (box) box.checked = getConfig().enabled;
  const el = statusEl();
  if (!el) return;
  let info = null;
  try {
    info = await ipc.logInfo();
  } catch (err) {
    info = null;
  }
  if (!info) {
    el.textContent = '无法读取日志目录';
    return;
  }
  const kb = info.bytes / 1024;
  const size = kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB';
  el.textContent = info.file + ' · ' + size + (info.degraded ? ' · 已降采样' : '') + (info.enabled ? '' : ' · 已停止');
}

export function initLogPanel() {
  const box = checkbox();
  if (box) {
    box.addEventListener('change', async () => {
      const enabled = box.checked;
      setEnabled(enabled);
      const cfg = getConfig();
      try {
        await ipc.saveSettings({ logging: { enabled, fullText: cfg.fullText, frameRate: cfg.frameRate } });
      } catch (err) {}
      refreshLogPanel();
    });
  }
  const open = document.getElementById('logging-open');
  if (open) {
    open.addEventListener('click', () => {
      ipc.logOpen();
    });
  }
  const clear = document.getElementById('logging-clear');
  if (clear) {
    clear.addEventListener('click', async () => {
      try {
        await ipc.logClear();
      } catch (err) {}
      refreshLogPanel();
    });
  }
}
