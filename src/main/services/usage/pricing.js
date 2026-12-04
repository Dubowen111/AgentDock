const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const IS_TEST = process.argv.some((arg) => arg.startsWith('--remote-debugging-port'));

let table = {};

function pricingFile() {
  return path.join(app.getPath('userData'), 'usage', IS_TEST ? 'test' : '', 'pricing.json');
}

function init() {
  table = {};
  try {
    const data = JSON.parse(fs.readFileSync(pricingFile(), 'utf8'));
    if (data && data.models && typeof data.models === 'object') table = data.models;
  } catch (err) {}
}

function modelKey(provider, model) {
  return provider + '|' + model;
}

function estimate(provider, model, usage) {
  const p = table[modelKey(provider, model)];
  if (!p || !usage) return null;
  const nums = [p.input, p.output, p.cacheWrite, p.cacheRead];
  if (!nums.every((v) => Number.isFinite(Number(v)))) return null;
  const cost =
    (usage.input * Number(p.input) +
      usage.output * Number(p.output) +
      usage.cacheWrite * Number(p.cacheWrite) +
      usage.cacheRead * Number(p.cacheRead)) / 1e6;
  if (!Number.isFinite(cost) || cost < 0) return null;
  return { cost: Math.round(cost * 1e6) / 1e6, currency: typeof p.currency === 'string' && p.currency ? p.currency : 'CNY' };
}

function list() {
  return JSON.parse(JSON.stringify(table));
}

function save(models) {
  table = {};
  if (models && typeof models === 'object') {
    for (const key of Object.keys(models)) {
      const p = models[key];
      if (!p || typeof p !== 'object') continue;
      table[key] = {
        input: Number(p.input) || 0,
        output: Number(p.output) || 0,
        cacheWrite: Number(p.cacheWrite) || 0,
        cacheRead: Number(p.cacheRead) || 0,
        currency: typeof p.currency === 'string' && p.currency ? p.currency : 'CNY'
      };
    }
  }
  try {
    fs.mkdirSync(path.dirname(pricingFile()), { recursive: true });
    fs.writeFileSync(pricingFile(), JSON.stringify({ models: table }, null, 2));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = { init, estimate, list, save };
