export function chatEsc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function chatInline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

export function chatMdTableRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function chatMdTable(rows) {
  let out = '<div class="chat-table-wrap"><table class="chat-table">';
  rows.forEach((cells, i) => {
    const tag = i === 0 ? 'th' : 'td';
    out += '<tr>' + cells.map((c) => '<' + tag + '>' + chatInline(chatEsc(c)) + '</' + tag + '>').join('') + '</tr>';
  });
  return out + '</table></div>';
}

export function chatMdText(text) {
  const lines = text.split('\n');
  let out = '';
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    const s = buf.join('\n');
    if (s.trim()) out += '<p>' + chatInline(chatEsc(s)).replace(/\n/g, '<br>') + '</p>';
    buf = [];
  };
  const isRow = (s) => /^\s*\|.*\|\s*$/.test(s);
  const isSep = (s) => /^\s*\|?[\s:|-]+\|?\s*$/.test(s) && s.indexOf('-') >= 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flush();
      const lv = h[1].length;
      out += '<h' + lv + '>' + chatInline(chatEsc(h[2])) + '</h' + lv + '>';
    } else if (isRow(line) && i + 1 < lines.length && isSep(lines[i + 1])) {
      flush();
      const rows = [chatMdTableRow(line)];
      i += 2;
      while (i < lines.length && isRow(lines[i])) {
        rows.push(chatMdTableRow(lines[i]));
        i++;
      }
      i--;
      out += chatMdTable(rows);
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      out += '<div class="chat-li">• ' + chatInline(chatEsc(line.replace(/^\s*[-*]\s+/, ''))) + '</div>';
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      flush();
      out += '<div class="chat-li">' + chatInline(chatEsc(line)) + '</div>';
    } else {
      buf.push(line);
    }
  }
  flush();
  return out;
}

export function chatMd(text) {
  const parts = String(text).split('```');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 2 === 1) {
      let body = part;
      const nl = part.indexOf('\n');
      if (nl >= 0) body = part.slice(nl + 1);
      out += '<pre class="chat-code"><code>' + chatEsc(body.replace(/\n$/, '')) + '</code></pre>';
    } else {
      out += chatMdText(part);
    }
  }
  return out;
}
