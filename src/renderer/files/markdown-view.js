import { escapeHtml } from '../core/format.js';

function inlineMd(s) {
  const codes = [];
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, (m, c) => {
      codes.push('<code>' + c + '</code>');
      return '\x00' + (codes.length - 1) + '\x00';
    })
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\x00(\d+)\x00/g, (m, i) => codes[+i]);
}

function renderMdList(items) {
  const nodes = items.map((s) => {
    const m = s.match(/^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)$/);
    return { indent: m[1].length, ordered: !!m[3], text: m[4] };
  });
  const build = (arr) => {
    const indent = arr[0].indent;
    let html = arr[0].ordered ? '<ol>' : '<ul>';
    let i = 0;
    while (i < arr.length) {
      if (arr[i].indent < indent) break;
      html += '<li>' + inlineMd(arr[i].text);
      i++;
      if (i < arr.length && arr[i].indent > indent) {
        const sub = [];
        while (i < arr.length && arr[i].indent > indent) sub.push(arr[i++]);
        html += build(sub);
      }
      html += '</li>';
    }
    return html + (arr[0].ordered ? '</ol>' : '</ul>');
  };
  return build(nodes);
}

export function renderMarkdown(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let html = '';
  let para = [];
  const flushPara = () => {
    if (!para.length) return;
    html += '<p>' + para.map(inlineMd).join('<br>') + '</p>';
    para = [];
  };
  const tableRow = /^\s*\|.*\|\s*$/;
  const tableSep = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
  const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*```([\w+-]*)\s*$/);
    if (fence) {
      flushPara();
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
      html += '<pre><code>' + escapeHtml(buf.join('\n')) + '</code></pre>';
      continue;
    }
    const head = line.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (head) {
      flushPara();
      const lvl = head[1].length;
      html += '<h' + lvl + '>' + inlineMd(head[2]) + '</h' + lvl + '>';
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushPara();
      html += '<hr>';
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      flushPara();
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      i--;
      html += '<blockquote>' + renderMarkdown(buf.join('\n')) + '</blockquote>';
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      flushPara();
      const items = [];
      const firstOrdered = /^\s*\d+[.)]\s+/.test(lines[i]);
      const firstIndent = lines[i].match(/^\s*/)[0].length;
      while (i < lines.length && (/^\s*[-*+]\s+/.test(lines[i]) || /^\s*\d+[.)]\s+/.test(lines[i]))) {
        const indent = lines[i].match(/^\s*/)[0].length;
        if (/^\s*\d+[.)]\s+/.test(lines[i]) !== firstOrdered && indent <= firstIndent) break;
        items.push(lines[i++]);
      }
      i--;
      html += renderMdList(items);
      continue;
    }
    if (tableRow.test(line) && i + 1 < lines.length && tableSep.test(lines[i + 1])) {
      flushPara();
      const rows = [lines[i++], lines[i++]];
      while (i < lines.length && tableRow.test(lines[i])) rows.push(lines[i++]);
      i--;
      let t = '<table><thead><tr>' + cells(rows[0]).map((c) => '<th>' + inlineMd(c) + '</th>').join('') + '</tr></thead><tbody>';
      for (let r = 2; r < rows.length; r++) t += '<tr>' + cells(rows[r]).map((c) => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>';
      html += t + '</tbody></table>';
      continue;
    }
    if (!line.trim()) {
      flushPara();
      continue;
    }
    para.push(line.trim());
  }
  flushPara();
  return html;
}
