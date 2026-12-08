const number = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = {
  port: number(process.env.PORT, 8787),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  aiProvider: process.env.AI_PROVIDER || 'local',
  openAiApiKey: process.env.OPENAI_API_KEY || '',
  openAiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openAiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  rateLimitWindowMs: number(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMax: number(process.env.RATE_LIMIT_MAX, 30),
  maxTextChars: number(process.env.MAX_TEXT_CHARS, 12_000),
  logLevel: process.env.LOG_LEVEL || 'info',
  // ephemeral = processed in memory, not stored for training by this server.
  privacyMode: process.env.PRIVACY_MODE || 'ephemeral',
};

export const privacyPolicy = {
  mode: config.privacyMode,
  storesText: false,
  trainsOnUserText: false,
  message:
    config.privacyMode === 'ephemeral'
      ? 'Text is processed ephemerally in memory by this server and is not stored for model training.'
      : 'Privacy mode is configured by the server operator.',
};
