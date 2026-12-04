const path = require('path');
const { CLAUDE_DIR } = require('../../paths');
const { readJsonFile } = require('../../util/json');
const { readSettings } = require('../settings');
const { modelDisplayName } = require('../models');

const PROVIDERS = [
  { id: 'claude', name: 'Claude' },
  { id: 'zhipu', name: '智谱 GLM' },
  { id: 'deepseek', name: 'DeepSeek' },
  { id: 'kimi', name: 'Kimi' },
  { id: 'qwen', name: 'Qwen' },
  { id: 'openai', name: 'OpenAI' },
  { id: 'other', name: '其他' }
];

function detectProvider(env) {
  const e = env || {};
  const text = [
    e.ANTHROPIC_BASE_URL,
    e.ANTHROPIC_DEFAULT_OPUS_MODEL,
    e.ANTHROPIC_DEFAULT_SONNET_MODEL,
    e.ANTHROPIC_DEFAULT_HAIKU_MODEL
  ].join(' ');
  if (/deepseek/i.test(text)) return 'deepseek';
  if (/bigmodel|zhipu|glm/i.test(text)) return 'zhipu';
  if (/moonshot|kimi/i.test(text)) return 'kimi';
  if (/dashscope|qwen|tongyi/i.test(text)) return 'qwen';
  if (/openai|gpt/i.test(text)) return 'openai';
  const base = String(e.ANTHROPIC_BASE_URL || '').trim();
  if (!base || /anthropic/i.test(base)) return 'claude';
  return 'other';
}

function readActiveConfig() {
  const data = readJsonFile(path.join(CLAUDE_DIR, 'settings.json')) || {};
  const env = data.env || {};
  const modelKey = typeof data.model === 'string' ? data.model : '';
  const overrides = data.modelOverrides && typeof data.modelOverrides === 'object' ? data.modelOverrides : {};
  const model = (modelKey && overrides[modelKey]) || modelKey || env.ANTHROPIC_DEFAULT_OPUS_MODEL || env.ANTHROPIC_DEFAULT_SONNET_MODEL || env.ANTHROPIC_DEFAULT_HAIKU_MODEL || '';
  const profile = (readSettings().modelNames || {})['settings.json'] || modelDisplayName(data) || '';
  return {
    provider: detectProvider(env),
    profile,
    model,
    baseUrl: String(env.ANTHROPIC_BASE_URL || '').trim(),
    apiKey: String(env.ANTHROPIC_AUTH_TOKEN || '').trim()
  };
}

module.exports = { PROVIDERS, detectProvider, readActiveConfig };
