import { els } from '../core/els.js';
import { hideQuickFolder } from '../quick/quickbar.js';
import { renderMarkdown } from '../files/markdown-view.js';

let skillDetailTimer = null;

function hideSkillDetail() {
  clearTimeout(skillDetailTimer);
  skillDetailTimer = null;
  els.skillDetail.classList.add('hidden');
}

function showSkillDetail(btn, detail) {
  clearTimeout(skillDetailTimer);
  skillDetailTimer = null;
  els.skillDetail.innerHTML = detail ? renderMarkdown(detail) : '<p>暂无功能详情</p>';
  els.skillDetail.classList.remove('hidden');
  els.skillDetail.onmouseenter = () => {
    clearTimeout(skillDetailTimer);
    skillDetailTimer = null;
  };
  els.skillDetail.onmouseleave = hideSkillDetail;
  const menu = els.ctxMenu.getBoundingClientRect();
  const item = btn.getBoundingClientRect();
  const w = els.skillDetail.offsetWidth;
  const h = els.skillDetail.offsetHeight;
  let left = menu.right + 6;
  if (left + w > window.innerWidth - 4) left = menu.left - w - 6;
  left = Math.max(4, Math.min(left, window.innerWidth - w - 4));
  const top = Math.max(4, Math.min(item.top, window.innerHeight - h - 4));
  els.skillDetail.style.left = left + 'px';
  els.skillDetail.style.top = top + 'px';
}

export function showContextMenu(items, x, y, up, width, height, className) {
  hideQuickFolder();
  hideSkillDetail();
  els.ctxMenu.className = 'hidden' + (className ? ' ' + className : '');
  els.ctxMenu.innerHTML = '';
  els.ctxMenu.style.width = width ? width + 'px' : '';
  els.ctxMenu.style.height = height ? height + 'px' : '';
  for (const item of items) {
    if (item.node) {
      els.ctxMenu.appendChild(item.node);
      continue;
    }
    if (item.sep) {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      els.ctxMenu.appendChild(sep);
      continue;
    }
    const btn = document.createElement('button');
    btn.textContent = item.label;
    if (item.active) btn.classList.add('active');
    if (item.desc) {
      const desc = document.createElement('span');
      desc.className = 'ctx-desc';
      desc.textContent = item.desc;
      btn.appendChild(desc);
    }
    if (item.detail !== undefined) {
      btn.addEventListener('mouseenter', () => showSkillDetail(btn, item.detail));
      btn.addEventListener('mouseleave', () => {
        skillDetailTimer = setTimeout(hideSkillDetail, 120);
      });
    }
    if (item.oncontext) {
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        item.oncontext(e);
      });
    }
    btn.addEventListener('click', () => {
      hideContextMenu();
      item.run();
    });
    els.ctxMenu.appendChild(btn);
  }
  els.ctxMenu.classList.remove('hidden');
  els.ctxMenu.scrollTop = 0;
  const rect = els.ctxMenu.getBoundingClientRect();
  const left = Math.max(4, Math.min(x, window.innerWidth - rect.width - 4));
  const top = up ? Math.max(4, y - rect.height) : Math.max(4, Math.min(y, window.innerHeight - rect.height - 4));
  els.ctxMenu.style.left = left + 'px';
  els.ctxMenu.style.top = top + 'px';
}

export function hideContextMenu() {
  hideSkillDetail();
  els.ctxMenu.classList.add('hidden');
}
