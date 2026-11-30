import { els } from '../core/els.js';
import { state } from '../core/state.js';
import { ipc } from '../core/ipc.js';
import { showToast } from '../core/feedback.js';
import { baseName, pathKey } from '../core/format.js';
import { MD_KEYS } from '../core/constants.js';
import { activateTab } from '../workspace/sessions.js';
import { replacePromptThumb, insertPromptText } from '../prompt/input.js';
import { renderMarkdown } from './markdown-view.js';

export async function openFileTab(filePath) {
  const existing = state.tabs.find((t) => t.kind === 'file' && pathKey(t.filePath) === pathKey(filePath));
  if (existing) {
    activateTab(existing);
    return;
  }
  if (/\.(md|markdown|mdown)$/i.test(filePath)) {
    await openMdTab(filePath);
    return;
  }
  const res = await ipc.readFile(filePath);
  if (!res || !res.ok) {
    showToast('文件读取失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  const pane = document.createElement('div');
  pane.className = 'term-pane file-pane';
  const toolbar = document.createElement('div');
  toolbar.className = 'file-toolbar';
  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = baseName(filePath);
  name.title = filePath;
  toolbar.appendChild(name);
  const body = document.createElement('div');
  body.className = 'file-body';
  let annoView = null;
  if (res.kind === 'image') {
    const view = { scale: 1, rotate: 0, tool: null, color: '#e03131', ops: [], draft: null, dirty: false, savedPath: null, selected: null, drag: null };
    annoView = view;
    const tools = document.createElement('span');
    tools.className = 'file-tools';
    const stage = document.createElement('div');
    stage.className = 'file-stage';
    const img = document.createElement('img');
    img.className = 'file-img';
    img.draggable = false;
    img.src = 'data:' + res.mime + ';base64,' + res.data;
    const canvas = document.createElement('canvas');
    stage.append(img, canvas);
    const zoomLabel = document.createElement('span');
    zoomLabel.className = 'file-zoom';
    const apply = () => {
      stage.style.transform = 'scale(' + view.scale + ') rotate(' + view.rotate + 'deg)';
      zoomLabel.textContent = Math.round(view.scale * 100) + '%';
    };
    const fitView = () => {
      if (!img.naturalWidth || !body.clientWidth || !body.clientHeight) return;
      view.scale = Math.min(1, (body.clientWidth - 16) / img.naturalWidth, (body.clientHeight - 16) / img.naturalHeight);
      apply();
    };
    img.addEventListener('load', () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      img.style.width = img.naturalWidth + 'px';
      img.style.height = img.naturalHeight + 'px';
      fitView();
    });
    const lineWidth = () => Math.max(2, Math.round(canvas.width / 500));
    const fontSize = () => Math.max(16, Math.round(canvas.width / 40));
    const drawOp = (c, op) => {
      c.lineWidth = lineWidth();
      c.strokeStyle = op.color;
      c.fillStyle = op.color;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const ps = op.points || [];
      if (op.tool === 'pen') {
        c.beginPath();
        ps.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
        c.stroke();
      } else if (op.tool === 'rect') {
        c.strokeRect(Math.min(ps[0].x, ps[1].x), Math.min(ps[0].y, ps[1].y), Math.abs(ps[1].x - ps[0].x), Math.abs(ps[1].y - ps[0].y));
      } else if (op.tool === 'arrow') {
        const a = ps[0];
        const b = ps[1];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const head = Math.max(10, lineWidth() * 5);
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - head * Math.cos(ang - Math.PI / 7), b.y - head * Math.sin(ang - Math.PI / 7));
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - head * Math.cos(ang + Math.PI / 7), b.y - head * Math.sin(ang + Math.PI / 7));
        c.stroke();
      } else if (op.tool === 'text') {
        c.font = 'bold ' + fontSize() + 'px "Microsoft YaHei", sans-serif';
        c.fillText(op.text, op.x, op.y);
      }
    };
    const opBBox = (op) => {
      if (op.tool === 'text') {
        const c = canvas.getContext('2d');
        c.font = 'bold ' + fontSize() + 'px "Microsoft YaHei", sans-serif';
        return { x: op.x, y: op.y - fontSize() * 0.8, w: Math.max(8, c.measureText(op.text).width), h: fontSize() };
      }
      const xs = op.points.map((q) => q.x);
      const ys = op.points.map((q) => q.y);
      const x = Math.min.apply(null, xs);
      const y = Math.min.apply(null, ys);
      return { x, y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
    };
    const hitOp = (p) => {
      const m = 6 / (view.scale || 1);
      for (let i = view.ops.length - 1; i >= 0; i--) {
        const b = opBBox(view.ops[i]);
        if (p.x >= b.x - m && p.x <= b.x + b.w + m && p.y >= b.y - m && p.y <= b.y + b.h + m) return i;
      }
      return null;
    };
    const redraw = () => {
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (const op of view.ops) drawOp(c, op);
      if (view.draft) drawOp(c, view.draft);
      if (view.selected != null && view.ops[view.selected]) {
        const b = opBBox(view.ops[view.selected]);
        c.save();
        c.strokeStyle = '#5b5bd6';
        c.setLineDash([6, 4]);
        c.lineWidth = 1;
        c.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        c.restore();
      }
    };
    view.redraw = redraw;
    const stagePoint = (e) => {
      const r = canvas.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const rad = (view.rotate * Math.PI) / 180;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      return {
        x: (dx * Math.cos(rad) + dy * Math.sin(rad)) / view.scale + canvas.width / 2,
        y: (-dx * Math.sin(rad) + dy * Math.cos(rad)) / view.scale + canvas.height / 2
      };
    };
    stage.addEventListener('pointerdown', (e) => {
      if (!view.tool || !canvas.width || e.target.tagName === 'INPUT') return;
      e.preventDefault();
      const p = stagePoint(e);
      if (view.tool === 'select') {
        const idx = hitOp(p);
        view.selected = idx;
        redraw();
        if (idx != null) {
          const op = view.ops[idx];
          view.drag = {
            start: p,
            op,
            base: op.points ? op.points.map((q) => ({ x: q.x, y: q.y })) : { x: op.x, y: op.y }
          };
          try {
            stage.setPointerCapture(e.pointerId);
          } catch (err) {}
        }
        return;
      }
      if (view.tool === 'text') {
        if (stage.querySelector('.anno-text')) return;
        const input = document.createElement('input');
        input.className = 'anno-text';
        input.placeholder = '输入文字，回车确认';
        input.style.left = p.x + 'px';
        input.style.top = p.y - fontSize() + 'px';
        input.style.fontSize = fontSize() + 'px';
        const commit = () => {
          const text = input.value.trim();
          input.remove();
          if (text) {
            view.ops.push({ tool: 'text', color: view.color, x: p.x, y: p.y, text });
            view.dirty = true;
            redraw();
          }
        };
        input.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Enter') {
            ev.preventDefault();
            commit();
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            input.value = '';
            commit();
          }
        });
        input.addEventListener('blur', commit);
        stage.appendChild(input);
        input.focus();
        return;
      }
      view.draft = { tool: view.tool, color: view.color, points: [p, p] };
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (err) {}
    });
    stage.addEventListener('pointermove', (e) => {
      if (view.drag) {
        const p = stagePoint(e);
        const dx = p.x - view.drag.start.x;
        const dy = p.y - view.drag.start.y;
        const op = view.drag.op;
        if (op.points) op.points = view.drag.base.map((q) => ({ x: q.x + dx, y: q.y + dy }));
        else {
          op.x = view.drag.base.x + dx;
          op.y = view.drag.base.y + dy;
        }
        redraw();
        return;
      }
      if (!view.draft) return;
      const p = stagePoint(e);
      if (view.draft.tool === 'pen') view.draft.points.push(p);
      else view.draft.points[1] = p;
      redraw();
    });
    const endDraft = (e) => {
      if (view.drag) {
        view.drag = null;
        view.dirty = true;
        return;
      }
      if (!view.draft) return;
      const d = view.draft;
      view.draft = null;
      if (e && d.tool !== 'pen') {
        try {
          d.points[1] = stagePoint(e);
        } catch (err) {}
      }
      const a = d.points[0];
      const b = d.points[d.points.length - 1];
      if (d.tool === 'pen' ? d.points.length > 1 : Math.hypot(b.x - a.x, b.y - a.y) >= 3) {
        view.ops.push(d);
        view.dirty = true;
      }
      redraw();
    };
    stage.addEventListener('pointerup', endDraft);
    stage.addEventListener('pointercancel', endDraft);
    const tool = (label, title, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', fn);
      tools.appendChild(b);
      return b;
    };
    const toolBtns = {};
    const setTool = (t) => {
      view.tool = view.tool === t ? null : t;
      view.selected = null;
      view.drag = null;
      stage.classList.toggle('annotate', !!view.tool);
      for (const key of Object.keys(toolBtns)) toolBtns[key].classList.toggle('active', view.tool === key);
      redraw();
    };
    toolBtns.select = tool('选择', '选中批注对象后可拖动；Delete 键或删除按钮删除', () => setTool('select'));
    toolBtns.pen = tool('画笔', '自由划线批注', () => setTool('pen'));
    toolBtns.rect = tool('矩形', '矩形批注', () => setTool('rect'));
    toolBtns.arrow = tool('箭头', '箭头批注', () => setTool('arrow'));
    toolBtns.text = tool('文字', '文字批注', () => setTool('text'));
    const color = document.createElement('input');
    color.type = 'color';
    color.className = 'file-color';
    color.value = view.color;
    color.title = '批注颜色';
    color.addEventListener('input', () => (view.color = color.value));
    tools.appendChild(color);
    tool('删除', '删除选中的批注对象', () => {
      if (view.selected == null || !view.ops[view.selected]) {
        showToast('请先用「选择」工具点选批注对象');
        return;
      }
      view.ops.splice(view.selected, 1);
      view.selected = null;
      view.dirty = true;
      redraw();
    });
    tool('↶', '撤销上一步批注', () => {
      view.ops.pop();
      redraw();
    });
    tool('清除', '清除全部批注', () => {
      view.ops = [];
      redraw();
    });
    const saveAnno = async () => {
      if (!view.ops.length) {
        showToast('还没有批注');
        return null;
      }
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height;
      const c = out.getContext('2d');
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const op of view.ops) drawOp(c, op);
      const saved = await ipc.savePng(filePath, out.toDataURL('image/png'));
      if (!saved || !saved.ok) {
        showToast('批注保存失败: ' + ((saved && saved.error) || '未知错误'));
        return null;
      }
      view.savedPath = saved.path;
      view.dirty = false;
      replacePromptThumb(filePath, saved.path);
      showToast('批注已保存: ' + saved.path);
      return saved.path;
    };
    tool('保存批注', '保存为新的PNG文件', saveAnno);
    tool('发送到输入框', '把图片路径填入输入框（有批注时自动先保存）', async () => {
      let sendPath = filePath;
      if (view.ops.length && (view.dirty || !view.savedPath)) {
        const saved = await saveAnno();
        if (saved) sendPath = saved;
      } else if (view.savedPath) {
        sendPath = view.savedPath;
      }
      if (!replacePromptThumb(filePath, sendPath)) insertPromptText(sendPath);
    });
    tool('－', '缩小', () => {
      view.scale = Math.max(0.1, view.scale / 1.25);
      apply();
    });
    tools.appendChild(zoomLabel);
    tool('＋', '放大', () => {
      view.scale = Math.min(10, view.scale * 1.25);
      apply();
    });
    tool('⟳', '旋转', () => {
      view.rotate = (view.rotate + 90) % 360;
      apply();
    });
    tool('1:1', '还原', () => {
      view.scale = 1;
      view.rotate = 0;
      apply();
    });
    body.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        view.scale = Math.min(10, Math.max(0.1, view.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
        apply();
      },
      { passive: false }
    );
    apply();
    toolbar.appendChild(tools);
    body.appendChild(stage);
  } else {
    const md = document.createElement('div');
    md.className = 'file-md';
    md.innerHTML = renderMarkdown(res.data);
    md.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') e.preventDefault();
    });
    body.appendChild(md);
  }
  pane.append(toolbar, body);
  els.terminals.appendChild(pane);
  const tab = {
    clientId: ++state.seq,
    kind: 'file',
    filePath,
    ptyId: null,
    cwd: filePath.replace(/[\\/][^\\/]*$/, ''),
    title: baseName(filePath),
    term: null,
    fit: null,
    pane,
    exited: false,
    busy: false,
    done: true,
    idleTimer: null
  };
  state.tabs.push(tab);
  activateTab(tab);
  if (annoView) tab.anno = annoView;
}

let mdKeysMask = null;

function hideMdKeys() {
  if (!mdKeysMask) return;
  if (mdKeysMask._onKey) document.removeEventListener('keydown', mdKeysMask._onKey);
  mdKeysMask.remove();
  mdKeysMask = null;
}

function showMdKeys() {
  hideMdKeys();
  const mask = document.createElement('div');
  mask.className = 'md-keys';
  const card = document.createElement('div');
  card.className = 'md-keys-card';
  const title = document.createElement('div');
  title.className = 'md-keys-title';
  title.textContent = 'Markdown 快捷键';
  const table = document.createElement('table');
  for (const [key, desc] of MD_KEYS) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.className = 'md-keys-k';
    td1.textContent = key;
    const td2 = document.createElement('td');
    td2.textContent = desc;
    tr.append(td1, td2);
    table.appendChild(tr);
  }
  const tip = document.createElement('div');
  tip.className = 'md-keys-tip';
  tip.textContent = '点击空白处或按 Esc 关闭';
  card.append(title, table, tip);
  mask.appendChild(card);
  mask.addEventListener('mousedown', (e) => {
    if (e.target === mask) hideMdKeys();
  });
  const onKey = (e) => {
    if (e.key === 'Escape') hideMdKeys();
  };
  document.addEventListener('keydown', onKey);
  mask._onKey = onKey;
  mdKeysMask = mask;
  document.body.appendChild(mask);
}

function mdEachLine(ta, fn) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  let le = v.indexOf('\n', e);
  if (le === -1) le = v.length;
  const block = v.slice(ls, le);
  const next = block.split('\n').map(fn).join('\n');
  if (next === block) return;
  ta.value = v.slice(0, ls) + next + v.slice(le);
  ta.setSelectionRange(ls, ls + next.length);
}

function mdHeading(ta, level) {
  mdEachLine(ta, (line) => {
    const m = line.match(/^(#{1,6})\s+/);
    const rest = m ? line.replace(/^#{1,6}\s+/, '') : line;
    if (level && (!m || m[1].length !== level)) return '#'.repeat(level) + ' ' + rest;
    return rest;
  });
}

function mdPrefix(ta, prefix) {
  mdEachLine(ta, (line) => (line.startsWith(prefix) ? line.slice(prefix.length) : prefix + line));
}

function mdWrap(ta, marker, placeholder) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  if (s >= marker.length && e + marker.length <= v.length) {
    const before = v.slice(s - marker.length, s);
    const after = v.slice(e, e + marker.length);
    if (before === marker && after === marker && e > s) {
      ta.value = v.slice(0, s - marker.length) + v.slice(s, e) + v.slice(e + marker.length);
      ta.setSelectionRange(s - marker.length, e - marker.length);
      return;
    }
  }
  const sel = v.slice(s, e) || placeholder;
  ta.value = v.slice(0, s) + marker + sel + marker + v.slice(e);
  ta.setSelectionRange(s + marker.length, s + marker.length + sel.length);
}

function mdLink(ta, isImage) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const sel = v.slice(s, e);
  const text = sel || (isImage ? '描述' : '链接文字');
  const insert = (isImage ? '![' : '[') + text + '](地址)';
  ta.value = v.slice(0, s) + insert + v.slice(e);
  const p = s + (isImage ? 2 : 1) + text.length + 3;
  ta.setSelectionRange(p, p + 2);
}

function mdCodeBlock(ta) {
  const v = ta.value;
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const sel = v.slice(s, e);
  if (sel) {
    ta.value = v.slice(0, s) + '```\n' + sel + '\n```' + v.slice(e);
    ta.setSelectionRange(s + 4, s + 4 + sel.length);
  } else {
    ta.value = v.slice(0, s) + '```\n\n```' + v.slice(e);
    ta.setSelectionRange(s + 4, s + 4);
  }
}

function mdHr(ta) {
  const v = ta.value;
  const s = ta.selectionStart;
  const ls = v.lastIndexOf('\n', s - 1) + 1;
  ta.value = v.slice(0, ls) + '---\n' + v.slice(ls);
  ta.setSelectionRange(ls + 4, ls + 4);
}

function mdParseBlocks(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  const blank = (s) => !s.trim();
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) {
      i++;
      continue;
    }
    if (/^\s*```/.test(line)) {
      const buf = [line];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
      if (i < lines.length) buf.push(lines[i++]);
      blocks.push({ type: 'code', text: buf.join('\n') });
      continue;
    }
    if (/^#{1,6}\s+/.test(line)) {
      blocks.push({ type: 'head', text: line });
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: 'hr', text: line });
      i++;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && !blank(lines[i]) && /^\s*>/.test(lines[i])) buf.push(lines[i++]);
      blocks.push({ type: 'quote', text: buf.join('\n') });
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const buf = [];
      while (i < lines.length && !blank(lines[i]) && (/^\s*[-*+]\s+/.test(lines[i]) || /^\s*\d+[.)]\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) buf.push(lines[i++]);
      blocks.push({ type: 'list', text: buf.join('\n') });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) buf.push(lines[i++]);
      blocks.push({ type: 'table', text: buf.join('\n') });
      continue;
    }
    const buf = [];
    while (i < lines.length && !blank(lines[i]) && !/^(#{1,6}\s+|\s*```|\s*>|\s*[-*+]\s|\s*\d+[.)]\s|\s*\|.*\|\s*$)/.test(lines[i])) buf.push(lines[i++]);
    blocks.push({ type: 'para', text: buf.join('\n') });
  }
  return blocks;
}

let mdOutlineWidth = 220;

export function getMdOutlineWidth() {
  return mdOutlineWidth;
}

export function setMdOutlineWidth(width) {
  mdOutlineWidth = Math.round(width);
  document.querySelectorAll('.md-outline').forEach((el) => { el.style.width = mdOutlineWidth + 'px'; });
}

export async function openMdTab(filePath) {
  const res = await ipc.readFile(filePath);
  if (!res || !res.ok) {
    showToast('文件读取失败: ' + ((res && res.error) || '未知错误'));
    return;
  }
  const pane = document.createElement('div');
  pane.className = 'term-pane file-pane';
  const toolbar = document.createElement('div');
  toolbar.className = 'file-toolbar';
  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = baseName(filePath);
  name.title = filePath;
  toolbar.appendChild(name);
  const tools = document.createElement('span');
  tools.className = 'file-tools';
  const body = document.createElement('div');
  body.className = 'md-body';
  const outline = document.createElement('div');
  outline.className = 'md-outline hidden';
  outline.style.width = mdOutlineWidth + 'px';
  const outlineDrag = document.createElement('div');
  outlineDrag.className = 'col-resizer md-outline-resizer hidden';
  const view = document.createElement('div');
  view.className = 'file-md mdb-view';
  body.append(outline, outlineDrag, view);

  const original = String(res.data || '').replace(/\r\n?/g, '\n');
  const blocks = mdParseBlocks(original);
  if (!blocks.length) blocks.push({ type: 'para', text: '' });
  const blockEls = [];
  let dirty = false;
  let editing = null;
  let outlineTimer = null;
  let savedSrc = original;

  const content = () => blocks.map((b) => b.text).join('\n\n') + '\n';
  const markDirty = () => {
    if (!dirty) {
      dirty = true;
      name.textContent = baseName(filePath) + ' ●';
    }
  };
  const doSave = async () => {
    commitEdit();
    const data = dirty ? content() : savedSrc;
    const r = await ipc.writeFile(filePath, data);
    if (r && r.ok) {
      if (dirty) savedSrc = data;
      dirty = false;
      name.textContent = baseName(filePath);
      showToast('已保存');
    } else {
      showToast('保存失败: ' + ((r && r.error) || '未知错误'));
    }
  };

  const autosize = (ta) => {
    ta.style.height = 'auto';
    ta.style.height = Math.max(21, ta.scrollHeight) + 'px';
  };
  const paintBlock = (idx) => {
    const b = blocks[idx];
    blockEls[idx].innerHTML = b.text.trim() ? renderMarkdown(b.text) : '';
  };
  const buildOutline = () => {
    outline.innerHTML = '';
    const items = [];
    blocks.forEach((b, i) => {
      if (b.type === 'head') {
        const m = b.text.match(/^(#{1,6})\s+(.*)$/);
        if (m) items.push({ level: m[1].length, text: m[2].replace(/\s*#+\s*$/, ''), idx: i });
      }
    });
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'md-outline-empty';
      empty.textContent = '暂无标题（用 # 号创建）';
      outline.appendChild(empty);
      return;
    }
    items.forEach((it) => {
      const b = document.createElement('button');
      b.className = 'md-outline-item';
      b.style.paddingLeft = 10 + (it.level - 1) * 13 + 'px';
      b.textContent = it.text || '(无标题文字)';
      b.title = it.text || '';
      b.addEventListener('click', () => {
        commitEdit();
        const el = blockEls[it.idx];
        if (el) el.scrollIntoView({ block: 'start' });
      });
      outline.appendChild(b);
    });
  };
  const scheduleOutline = () => {
    clearTimeout(outlineTimer);
    outlineTimer = setTimeout(buildOutline, 150);
  };
  const rebuild = () => {
    view.innerHTML = '';
    blockEls.length = 0;
    for (const b of blocks) {
      const el = document.createElement('div');
      el.className = 'mdb mdb-' + b.type;
      el.innerHTML = b.text.trim() ? renderMarkdown(b.text) : '';
      view.appendChild(el);
      blockEls.push(el);
    }
    scheduleOutline();
  };

  const commitEdit = () => {
    if (!editing) return;
    const { idx, ta } = editing;
    editing = null;
    if (ta.value !== blocks[idx].text) {
      blocks[idx].text = ta.value;
      markDirty();
    }
    paintBlock(idx);
    scheduleOutline();
  };

  const editBlock = (idx, caret) => {
    commitEdit();
    if (idx < 0 || idx >= blocks.length) return;
    const ta = document.createElement('textarea');
    ta.className = 'mdb-edit';
    ta.spellcheck = false;
    ta.value = blocks[idx].text;
    blockEls[idx].innerHTML = '';
    blockEls[idx].appendChild(ta);
    autosize(ta);
    ta.focus();
    const p = caret == null ? ta.value.length : caret;
    ta.setSelectionRange(p, p);
    editing = { idx, ta };
    ta.addEventListener('input', () => {
      autosize(ta);
      markDirty();
    });
    ta.addEventListener('blur', () => {
      if (editing && editing.ta === ta) commitEdit();
    });
  };

  view.addEventListener('mousedown', (e) => {
    const el = e.target.closest ? e.target.closest('.mdb') : null;
    if (editing && blockEls[editing.idx] === el) return;
    if (el) {
      const idx = blockEls.indexOf(el);
      if (idx >= 0) requestAnimationFrame(() => editBlock(idx));
      return;
    }
    if (e.target === view) {
      requestAnimationFrame(() => {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'para' && !last.text.trim()) editBlock(blocks.length - 1, 0);
        else {
          blocks.push({ type: 'para', text: '' });
          rebuild();
          markDirty();
          editBlock(blocks.length - 1, 0);
        }
      });
    }
  });

  view.addEventListener('keydown', (e) => {
    const ta = e.target;
    if (!ta.classList || !ta.classList.contains('mdb-edit') || !editing || editing.ta !== ta) return;
    const idx = editing.idx;
    if (e.ctrlKey && !e.altKey) {
      const shift = e.shiftKey;
      const k = e.key.toLowerCase();
      let done = true;
      if (!shift && e.key >= '1' && e.key <= '6') mdHeading(ta, +e.key);
      else if (!shift && e.key === '0') mdHeading(ta, 0);
      else if (!shift && k === 'b') mdWrap(ta, '**', '加粗');
      else if (!shift && k === 'i') mdWrap(ta, '*', '斜体');
      else if (shift && k === 'x') mdWrap(ta, '~~', '删除线');
      else if (shift && e.code === 'Backquote') mdWrap(ta, '`', '代码');
      else if (shift && k === 'k') mdCodeBlock(ta);
      else if (!shift && k === 'k') mdLink(ta, false);
      else if (shift && k === 'i') mdLink(ta, true);
      else if (shift && k === 'q') mdPrefix(ta, '> ');
      else if (!shift && k === 'l') mdPrefix(ta, '- ');
      else if (shift && k === 'o') mdPrefix(ta, '1. ');
      else if (shift && e.code === 'Minus') mdHr(ta);
      else if (!shift && k === 's') {
        e.preventDefault();
        doSave();
        return;
      } else done = false;
      if (done) {
        e.preventDefault();
        autosize(ta);
        markDirty();
        scheduleOutline();
        return;
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      commitEdit();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart;
      ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(ta.selectionEnd);
      ta.setSelectionRange(s + 2, s + 2);
      autosize(ta);
      markDirty();
      return;
    }
    if (e.key === 'Backspace' && ta.selectionStart === 0 && ta.selectionEnd === 0 && !ta.value && blocks.length > 1) {
      e.preventDefault();
      blocks.splice(idx, 1);
      editing = null;
      rebuild();
      markDirty();
      editBlock(Math.max(0, idx - 1));
      return;
    }
    if (e.key === 'ArrowUp' && ta.selectionStart === 0 && ta.selectionEnd === 0 && idx > 0) {
      e.preventDefault();
      editBlock(idx - 1);
      return;
    }
    if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length && ta.selectionEnd === ta.value.length && idx < blocks.length - 1) {
      e.preventDefault();
      editBlock(idx + 1);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      const b = blocks[idx];
      if (b.type === 'code') return;
      const pos = ta.selectionStart;
      const ls = ta.value.lastIndexOf('\n', pos - 1) + 1;
      let le = ta.value.indexOf('\n', pos);
      if (le === -1) le = ta.value.length;
      const line = ta.value.slice(ls, le);
      const lm = line.match(/^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/);
      if (b.type === 'quote') {
        const qm = line.match(/^(\s*)>\s?(.*)$/);
        if (qm) {
          e.preventDefault();
          if (!qm[2].trim()) {
            b.text = (ta.value.slice(0, ls) + ta.value.slice(le + 1 <= ta.value.length ? le + 1 : ta.value.length)).replace(/\n+$/, '');
            editing = null;
            if (b.text.trim()) {
              blocks.splice(idx + 1, 0, { type: 'para', text: '' });
              rebuild();
              markDirty();
              editBlock(idx + 1, 0);
            } else {
              blocks.splice(idx, 1, { type: 'para', text: '' });
              rebuild();
              markDirty();
              editBlock(idx, 0);
            }
            return;
          }
          const ins = '\n> ';
          ta.value = ta.value.slice(0, pos) + ins + ta.value.slice(ta.selectionEnd);
          ta.setSelectionRange(pos + ins.length, pos + ins.length);
          autosize(ta);
          markDirty();
          return;
        }
      }
      if (b.type === 'list' && lm) {
        e.preventDefault();
        if (!lm[4].trim()) {
          b.text = (ta.value.slice(0, ls) + ta.value.slice(le + 1 <= ta.value.length ? le + 1 : ta.value.length)).replace(/\n+$/, '');
          editing = null;
          if (b.text.trim()) {
            blocks.splice(idx + 1, 0, { type: 'para', text: '' });
            rebuild();
            markDirty();
            editBlock(idx + 1, 0);
          } else {
            blocks.splice(idx, 1, { type: 'para', text: '' });
            rebuild();
            markDirty();
            editBlock(idx, 0);
          }
          return;
        }
        const marker = lm[1] + (lm[3] ? parseInt(lm[3], 10) + 1 + lm[2].slice(lm[3].length) : lm[2]) + ' ';
        const ins = '\n' + marker;
        ta.value = ta.value.slice(0, pos) + ins + ta.value.slice(ta.selectionEnd);
        ta.setSelectionRange(pos + ins.length, pos + ins.length);
        autosize(ta);
        markDirty();
        return;
      }
      e.preventDefault();
      const after = ta.value.slice(pos);
      b.text = ta.value.slice(0, pos);
      editing = null;
      if (after) blocks.splice(idx + 1, 0, { type: 'para', text: after });
      blocks.splice(idx + 1, 0, { type: 'para', text: '' });
      rebuild();
      markDirty();
      editBlock(idx + 1, 0);
      return;
    }
  });

  const tool = (label, title, fn) => {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.title = title;
    btn.addEventListener('click', fn);
    tools.appendChild(btn);
    return btn;
  };
  tool('保存', '保存（Ctrl+S）', doSave);
  const outlineBtn = tool('大纲', '查看目录', () => {
    const open = outline.classList.contains('hidden');
    outline.classList.toggle('hidden', !open);
    outlineDrag.classList.toggle('hidden', !open);
    outlineBtn.classList.toggle('active', open);
    if (open) buildOutline();
  });
  tool('快捷键', '查看格式快捷键', showMdKeys);

  let owDragging = false;
  let owStartX = 0;
  let owStartW = 0;
  outlineDrag.addEventListener('mousedown', (e) => {
    owDragging = true;
    owStartX = e.clientX;
    owStartW = outline.getBoundingClientRect().width;
    document.body.classList.add('resizing');
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!owDragging) return;
    mdOutlineWidth = Math.round(Math.min(480, Math.max(120, owStartW + (e.clientX - owStartX))));
    outline.style.width = mdOutlineWidth + 'px';
  });
  window.addEventListener('mouseup', () => {
    if (!owDragging) return;
    owDragging = false;
    document.body.classList.remove('resizing');
    ipc.saveSettings({ mdOutlineWidth: mdOutlineWidth });
  });

  toolbar.appendChild(tools);
  pane.append(toolbar, body);
  els.terminals.appendChild(pane);
  const tab = {
    clientId: ++state.seq,
    kind: 'file',
    filePath,
    ptyId: null,
    cwd: filePath.replace(/[\\/][^\\/]*$/, ''),
    title: baseName(filePath),
    term: null,
    fit: null,
    pane,
    exited: false,
    busy: false,
    done: true,
    idleTimer: null
  };
  state.tabs.push(tab);
  activateTab(tab);
  rebuild();
}
