// ---------------------------------------------------------------------------
// Provider & model definitions — single source of truth
// ---------------------------------------------------------------------------
const PROVIDERS = {
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    type: 'openai',                    // API protocol: 'openai' | 'anthropic' | 'gemini'
    baseURL: 'https://api.deepseek.com',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    website: 'https://platform.deepseek.com',
    models: [
      { id: 'deepseek-v4-pro',    name: 'DeepSeek V4 Pro',    vision: false },
      { id: 'deepseek-v4-flash',  name: 'DeepSeek V4 Flash',  vision: false },
    ],
  },

  openai: {
    id: 'openai',
    name: 'OpenAI',
    type: 'openai',
    baseURL: 'https://api.openai.com/v1',
    apiKeyEnv: 'OPENAI_API_KEY',
    website: 'https://platform.openai.com',
    models: [
      { id: 'gpt-4o',             name: 'GPT-4o',              vision: true },
      { id: 'gpt-4o-mini',        name: 'GPT-4o Mini',         vision: true },
      { id: 'o3-mini',            name: 'o3-mini',             vision: false },
      { id: 'gpt-4.1',            name: 'GPT-4.1',             vision: true },
    ],
  },

  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    type: 'anthropic',
    baseURL: 'https://api.anthropic.com',
    apiKeyEnv: 'ANTHROPIC_API_KEY',
    website: 'https://console.anthropic.com',
    models: [
      { id: 'claude-opus-4-8',    name: 'Claude Opus 4.8',     vision: true },
      { id: 'claude-sonnet-4-6',  name: 'Claude Sonnet 4.6',   vision: true },
      { id: 'claude-haiku-4-5',   name: 'Claude Haiku 4.5',    vision: true },
    ],
  },

  moonshot: {
    id: 'moonshot',
    name: 'Moonshot (Kimi)',
    type: 'openai',
    baseURL: 'https://api.moonshot.cn/v1',
    apiKeyEnv: 'MOONSHOT_API_KEY',
    website: 'https://platform.moonshot.cn',
    models: [
      { id: 'moonshot-v1-8k',     name: 'Moonshot v1 8K',      vision: false },
      { id: 'moonshot-v1-32k',    name: 'Moonshot v1 32K',     vision: false },
      { id: 'moonshot-v1-128k',   name: 'Moonshot v1 128K',    vision: false },
      { id: 'kimi-latest',        name: 'Kimi Latest',         vision: true },
    ],
  },

  zhipu: {
    id: 'zhipu',
    name: 'Zhipu (GLM)',
    type: 'openai',
    baseURL: 'https://open.bigmodel.cn/api/paas/v4',
    apiKeyEnv: 'ZHIPU_API_KEY',
    website: 'https://open.bigmodel.cn',
    models: [
      { id: 'glm-4-plus',         name: 'GLM-4 Plus',          vision: true },
      { id: 'glm-4-flash',        name: 'GLM-4 Flash',         vision: true },
      { id: 'glm-4v-plus',        name: 'GLM-4V Plus',         vision: true },
    ],
  },

  qwen: {
    id: 'qwen',
    name: 'Qwen (Tongyi)',
    type: 'openai',
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKeyEnv: 'QWEN_API_KEY',
    website: 'https://dashscope.console.aliyun.com',
    models: [
      { id: 'qwen-max',           name: 'Qwen Max',            vision: true },
      { id: 'qwen-plus',          name: 'Qwen Plus',           vision: true },
      { id: 'qwen-turbo',         name: 'Qwen Turbo',          vision: false },
    ],
  },

  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    type: 'gemini',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta',
    apiKeyEnv: 'GEMINI_API_KEY',
    website: 'https://aistudio.google.com',
    models: [
      { id: 'gemini-2.5-pro',     name: 'Gemini 2.5 Pro',      vision: true },
      { id: 'gemini-2.5-flash',   name: 'Gemini 2.5 Flash',    vision: true },
    ],
  },
};

// ---------------------------------------------------------------------------
// Flattened model list (for the plugin dropdown)
// ---------------------------------------------------------------------------
function getAllModels() {
  const result = [];
  for (const [providerId, provider] of Object.entries(PROVIDERS)) {
    for (const model of provider.models) {
      result.push({
        id: model.id,
        name: model.name,
        providerId: providerId,
        providerName: provider.name,
        vision: model.vision,
      });
    }
  }
  return result;
}

function getProvider(id) {
  return PROVIDERS[id] || null;
}

function resolveProviderByModel(modelId) {
  for (const [providerId, provider] of Object.entries(PROVIDERS)) {
    if (provider.models.some((m) => m.id === modelId)) {
      return { provider, providerId };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Resolve API key for a provider: request body > env var > null
// ---------------------------------------------------------------------------
function resolveApiKey(providerId, bodyApiKey) {
  const provider = getProvider(providerId);
  if (!provider) return null;
  if (bodyApiKey && bodyApiKey.trim()) return bodyApiKey.trim();
  return process.env[provider.apiKeyEnv] || '';
}

module.exports = {
  PROVIDERS,
  getAllModels,
  getProvider,
  resolveProviderByModel,
  resolveApiKey,
};
