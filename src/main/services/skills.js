const path = require('path');
const fs = require('fs');
const { SKILLS_DIR } = require('../paths');

function frontmatterField(block, key) {
  const lines = block.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(new RegExp('^' + key + ':\\s*(.*)$'));
    if (!m) continue;
    const value = m[1].trim();
    const indent = lines[i].match(/^\s*/)[0].length;
    if (!/^[>|][+-]?$/.test(value)) return value.replace(/^["']|["']$/g, '');
    const parts = [];
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j];
      if (!line.trim()) continue;
      if (line.match(/^\s*/)[0].length <= indent) break;
      parts.push(line.trim());
    }
    return parts.join(value[0] === '|' ? '\n' : ' ').trim();
  }
  return '';
}

function markdownSection(text, title) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let start = -1;
  let level = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m && m[2].trim() === title) {
      start = i + 1;
      level = m[1].length;
      break;
    }
  }
  if (start < 0) return '';
  const out = [];
  for (let i = start; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+/);
    if (m && m[1].length <= level) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

function list() {
  const skills = [];
  let entries = [];
  try {
    entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true });
  } catch (err) {
    return skills;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
    const full = path.join(SKILLS_DIR, entry.name);
    let stat = null;
    try {
      stat = fs.statSync(full);
    } catch (err) {
      continue;
    }
    let file = null;
    if (stat.isDirectory()) {
      const candidate = path.join(full, 'SKILL.md');
      try {
        if (fs.existsSync(candidate)) file = candidate;
      } catch (err) {}
    } else if (stat.isFile() && /\.md$/i.test(entry.name)) {
      file = full;
    }
    if (!file) continue;
    let name = entry.name.replace(/\.md$/i, '');
    let description = '';
    let summary = '';
    let detail = '';
    try {
      const text = fs.readFileSync(file, 'utf8');
      const fm = text.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/);
      if (fm) {
        const n = frontmatterField(fm[1], 'name');
        const d = frontmatterField(fm[1], 'description');
        if (n) name = n;
        if (d) description = d;
      }
      summary = markdownSection(text, '功能简介');
      detail = markdownSection(text, '功能详情');
    } catch (err) {}
    skills.push({ name, description, summary, detail, dir: stat.isDirectory() ? full : path.dirname(full), file });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  return skills;
}

module.exports = { list };
