const path = require('path');
const fs = require('fs');
const os = require('os');
const { POEM_XLSX } = require('../paths');

function decodeXmlEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&');
}

async function loadPoemsFromXlsx() {
  const extractZip = require('extract-zip');
  const tmp = path.join(os.tmpdir(), 'my-claude-poems-' + Date.now());
  try {
    await extractZip(POEM_XLSX, { dir: tmp });
    const ssPath = path.join(tmp, 'xl', 'sharedStrings.xml');
    let strings = [];
    if (fs.existsSync(ssPath)) {
      const xml = fs.readFileSync(ssPath, 'utf8');
      strings = Array.from(xml.matchAll(/<si>([\s\S]*?)<\/si>/g)).map((m) =>
        decodeXmlEntities(Array.from(m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((t) => t[1]).join(''))
      );
    }
    const sheetDir = path.join(tmp, 'xl', 'worksheets');
    const sheetFile = fs.readdirSync(sheetDir).filter((f) => f.endsWith('.xml'))[0];
    if (!sheetFile) return null;
    const xml = fs.readFileSync(path.join(sheetDir, sheetFile), 'utf8');
    const colLetters = (ref) => (ref.match(/^[A-Z]+/) || [''])[0];
    const rows = Array.from(xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)).map((m) => {
      const cells = {};
      for (const cm of m[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*)>([\s\S]*?)<\/c>/g)) {
        const col = colLetters(cm[1]);
        const attrs = cm[2];
        const body = cm[3];
        let v = '';
        const vm = body.match(/<v>([\s\S]*?)<\/v>/);
        if (vm) v = decodeXmlEntities(vm[1]);
        const isM = body.match(/<t[^>]*>([\s\S]*?)<\/t>/);
        if (/t="inlineStr"/.test(attrs) && isM) v = decodeXmlEntities(isM[1]);
        if (/t="s"/.test(attrs)) {
          const idx = parseInt(v, 10);
          v = Number.isFinite(idx) && strings[idx] !== undefined ? strings[idx] : '';
        }
        cells[col] = String(v).trim();
      }
      return cells;
    });
    const poems = rows.slice(1).filter((r) => r.A).map((r) => ({
      title: r.A,
      time: r.B || '',
      bg: r.C || '',
      context: r.D || '',
      quotes: String(r.E || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    })).filter((p) => p.quotes.length && p.time);
    return poems;
  } catch (err) {
    return null;
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (err) {}
  }
}

async function load() {
  if (!fs.existsSync(POEM_XLSX)) return null;
  return await loadPoemsFromXlsx();
}

const POEM_FONT_FILES = [
  { file: 'STXINGKA.TTF', name: '华文行楷' },
  { file: 'STXINWEI.TTF', name: '华文新魏' },
  { file: 'STLITI.TTF', name: '华文隶书' },
  { file: 'STHUPO.TTF', name: '华文琥珀' },
  { file: 'STKAITI.TTF', name: '华文楷体' },
  { file: 'STFANGSO.TTF', name: '华文仿宋' },
  { file: 'SIMLI.TTF', name: '隶书' },
  { file: 'SIMKAI.TTF', name: '楷体' },
  { file: 'SIMFANG.TTF', name: '仿宋' }
];

function fonts() {
  const dirs = [path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'), path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts')];
  return POEM_FONT_FILES.filter((f) => dirs.some((d) => fs.existsSync(path.join(d, f.file)))).map((f) => f.name);
}

module.exports = { load, fonts };
