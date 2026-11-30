const bridge = window.api;

const dotEl = document.getElementById('peek-dot');
const statusEl = document.getElementById('peek-status');
const answerEl = document.getElementById('peek-answer');
const inputEl = document.getElementById('peek-input');
const sendBtn = document.getElementById('peek-send');

function applyStatus(text) {
  const value = String(text || '').trim() || '待开始';
  statusEl.textContent = value;
  dotEl.className = '';
  if (value.includes('已完成')) dotEl.className = 'done';
  else if (value.includes('出错') || value.includes('中断') || value.includes('失败')) dotEl.className = 'failed';
  else if (value !== '待开始') dotEl.className = 'running';
}

function nearBottom(el) {
  return el.scrollHeight - el.scrollTop - el.clientHeight < 32;
}

function applyAnswer(html) {
  const next = String(html || '');
  const stick = nearBottom(answerEl);
  if (answerEl.dataset.html !== next) {
    answerEl.innerHTML = next;
    answerEl.dataset.html = next;
    answerEl.classList.toggle('empty', !next.trim());
    if (stick) answerEl.scrollTop = answerEl.scrollHeight;
  }
}

function applyFontScale(v) {
  const scale = Number(v);
  if (!Number.isFinite(scale) || scale <= 0) return;
  document.documentElement.style.setProperty('--font-scale', String(scale));
}

function applyTheme(theme) {
  const root = document.documentElement.style;
  const tokens = (theme && theme.tokens) || {};
  for (const [key, value] of Object.entries(tokens)) {
    if (typeof value === 'string' && value.trim()) root.setProperty(key, value);
  }
}

bridge.onPeekInit((p) => {
  if (!p) return;
  applyFontScale(p.fontScale);
  applyStatus(p.status);
  answerEl.dataset.html = '';
  applyAnswer(p.answerHtml);
});

bridge.onPeekTitle((t) => {
  const text = String(t || '');
  if (text.includes('已完成')) applyStatus('已完成');
  else if (text.includes('执行中')) applyStatus('执行中');
});

function submitPeek() {
  const text = inputEl.value.trim();
  if (!text) return;
  inputEl.value = '';
  autoGrow();
  bridge.peekSubmit(text);
  inputEl.focus();
}

function autoGrow() {
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 82) + 'px';
}

sendBtn.addEventListener('click', submitPeek);
inputEl.addEventListener('input', autoGrow);
inputEl.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey) return;
  e.preventDefault();
  submitPeek();
});

let peekMouseInside = false;
function peekReportHover() {
  bridge.sendPeekHover(peekMouseInside || document.activeElement === inputEl);
}
document.body.addEventListener('mouseenter', () => {
  peekMouseInside = true;
  peekReportHover();
});
document.body.addEventListener('mouseleave', () => {
  peekMouseInside = false;
  peekReportHover();
});
inputEl.addEventListener('focus', () => {
  if (!peekMouseInside) peekReportHover();
});
inputEl.addEventListener('blur', () => {
  if (!peekMouseInside) peekReportHover();
});

bridge.loadSettings().then((s) => applyTheme(s && s.theme)).catch(() => {});
bridge.sendPeekReady();
answerEl.scrollTop = answerEl.scrollHeight;
