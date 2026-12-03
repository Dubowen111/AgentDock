import fs from 'node:fs';
import { withPage, check, report } from './ui-verify.mjs';

const port = process.argv[2] || '9334';
const SETTINGS = 'C:/Users/DBW/.claude/settings.json';
const readEffort = () => {
  const d = JSON.parse(fs.readFileSync(SETTINGS, 'utf8'));
  return (d.env && d.env.CLAUDE_CODE_EFFORT_LEVEL) || '';
};
const waitPort = async () => {
  for (let i = 0; i < 20; i++) {
    try { await fetch('http://127.0.0.1:' + port + '/json'); return; } catch (err) {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('CDP 端口 ' + port + ' 未就绪');
};

await waitPort();
await withPage(port, async (ctx) => {
  const results = [];
  const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];
  const LABELS = { low: '低', medium: '中', high: '高', xhigh: '超高', max: '最高' };
  const original = readEffort();
  const originalIdx = Math.max(0, LEVELS.indexOf(original));
  const expectedChip = '思考·' + (LABELS[LEVELS[originalIdx]] || '');
  await ctx.mouse(400, 300);
  await ctx.sleep(400);
  await ctx.sleep(1500);

  const dom = await ctx.js(`(() => {
    const wrap = document.getElementById('effort-wrap');
    const pop = document.getElementById('effort-pop');
    const inp = document.getElementById('effort-select');
    const chip = document.getElementById('effort-value');
    const w = wrap.getBoundingClientRect();
    const popStyle = getComputedStyle(pop);
    return {
      chip: chip.textContent,
      value: inp.value,
      wrapW: Math.round(w.width),
      popVisible: popStyle.visibility !== 'hidden' && Number(popStyle.opacity) > 0.5,
      popOpacity: popStyle.opacity
    };
  })()`);
  results.push(check('平时收起为胶囊（宽<100px）', dom.wrapW < 100, 'wrap宽=' + dom.wrapW + 'px'));
  results.push(check('胶囊显示测前档位 ' + expectedChip, dom.chip === expectedChip, 'chip=' + dom.chip));
  results.push(check('浮层平时隐藏', !dom.popVisible, 'opacity=' + dom.popOpacity));

  const changed = await ctx.js(`(() => {
    const inp = document.getElementById('effort-select');
    inp.value = '3';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return document.getElementById('effort-value').textContent;
  })()`);
  await ctx.sleep(800);
  results.push(check('调到第4档胶囊变"思考·超高"', changed === '思考·超高', 'chip=' + changed));
  results.push(check('落盘 CLAUDE_CODE_EFFORT_LEVEL=xhigh', readEffort() === 'xhigh', 'stored=' + readEffort()));

  await ctx.js(`(() => {
    const inp = document.getElementById('effort-select');
    inp.value = '${originalIdx}';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await ctx.sleep(800);
  results.push(check('还原测前档位落盘 ' + (original || 'medium'), readEffort() === (original || 'medium') && (await ctx.js(`document.getElementById('effort-value').textContent`)) === expectedChip, 'stored=' + readEffort()));

  const rect = await ctx.js(`(() => {
    const r = document.getElementById('effort-wrap').getBoundingClientRect();
    return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  })()`);
  const pos = JSON.parse(rect);
  await ctx.mouse(pos.x, pos.y);
  await ctx.sleep(600);
  const hover = await ctx.js(`(() => {
    const popStyle = getComputedStyle(document.getElementById('effort-pop'));
    return { opacity: popStyle.opacity, visible: popStyle.visibility !== 'hidden' };
  })()`);
  results.push(check('悬停展开滑杆浮层', Number(hover.opacity) > 0.5 && hover.visible, 'opacity=' + hover.opacity));

  process.exitCode = report(results);
});
