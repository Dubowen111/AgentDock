import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { insertText } from './input.js';

export async function saveDroppedFile(file) {
  const buffer = await file.arrayBuffer();
  let name = file.name || 'paste.bin';
  if (!name.includes('.')) {
    if (file.type === 'image/png') name = 'paste.png';
    else if (file.type === 'image/jpeg') name = 'paste.jpg';
    else if (file.type === 'image/webp') name = 'paste.webp';
    else if (file.type === 'image/gif') name = 'paste.gif';
    else name = 'paste.bin';
  }
  return ipc.saveImage(name, buffer);
}

export async function handlePaste(event) {
  const items = event.clipboardData && event.clipboardData.items;
  if (!items) return;
  const files = [];
  for (const item of items) {
    if (item.kind === 'file') {
      const f = item.getAsFile();
      if (f) files.push(f);
    }
  }
  if (!files.length) {
    const text = event.clipboardData ? event.clipboardData.getData('text/plain') : '';
    if (text) {
      event.preventDefault();
      insertText(text.replace(/\r\n/g, '\n'));
    }
    return;
  }
  event.preventDefault();
  for (const file of files) {
    try {
      const saved = await saveDroppedFile(file);
      insertText('"' + saved + '"');
    } catch (err) {
      showToast('图片保存失败: ' + err.message);
    }
  }
}

export async function handleDrop(event) {
  event.preventDefault();
  document.body.classList.remove('dragging');
  const files = Array.from((event.dataTransfer && event.dataTransfer.files) || []);
  if (!files.length) return;
  for (const file of files) {
    try {
      const src = ipc.filePath(file);
      const saved = src ? await ipc.copyFile(src) : await saveDroppedFile(file);
      insertText('"' + saved + '"');
    } catch (err) {
      showToast('附件保存失败: ' + err.message);
    }
  }
}
