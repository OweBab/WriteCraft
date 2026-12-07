import { Router } from 'express';
import { config, privacyPolicy } from '../config.js';
import { alternativesWithProvider, transformWithProvider } from '../services/aiProvider.js';
import { logger } from '../lib/logger.js';

export const api = Router();

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  err.code = 'INVALID_REQUEST';
  return err;
}

function validateTransformBody(body) {
  if (!body || typeof body !== 'object') throw badRequest('Request body must be a JSON object.');
  const { text, controls } = body;
  if (typeof text !== 'string') throw badRequest('`text` must be a string.');
  if (!text.trim()) throw badRequest('`text` is required.');
  if (text.length > config.maxTextChars) {
    throw badRequest(`\`text\` is too long (max ${config.maxTextChars} characters).`);
  }
  if (controls !== undefined && (typeof controls !== 'object' || controls === null || Array.isArray(controls))) {
    throw badRequest('`controls` must be an object when provided.');
  }
  return { text, controls: controls || {} };
}

api.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'writecraft-server',
    time: new Date().toISOString(),
    provider: config.aiProvider,
    limits: { maxTextChars: config.maxTextChars, rateLimitMax: config.rateLimitMax, rateLimitWindowMs: config.rateLimitWindowMs },
    privacy: privacyPolicy,
  });
});

api.get('/privacy', (_req, res) => {
  res.json({
    ...privacyPolicy,
    details: [
      'Requests are processed in memory for generating a response.',
      'This server does not persist your text in request logs.',
      'AI provider keys are stored server-side in environment variables.',
      'If an external AI provider is enabled, that provider’s policy applies.',
    ],
  });
});

api.post('/transform', async (req, res, next) => {
  try {
    const input = validateTransformBody(req.body);
    const started = Date.now();
    const result = await transformWithProvider(input);
    const payload = {
      ok: true,
      requestId: req.requestId,
      originalLength: input.text.length,
      result: {
        refined: result.refined,
        notes: result.notes || [],
        provider: result.provider,
      },
      privacy: { mode: privacyPolicy.mode, stored: false, trainedOn: false },
      meta: { latencyMs: Date.now() - started },
    };

    logger.info('transform.complete', {
      requestId: req.requestId,
      provider: result.provider,
      inputChars: input.text.length,
      outputChars: (result.refined || '').length,
      latencyMs: payload.meta.latencyMs,
    });

    const wantsStream = req.query.stream === '1' || (req.get('accept') || '').includes('application/x-ndjson');
    if (wantsStream) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Transfer-Encoding', 'chunked');
      res.write(JSON.stringify({ type: 'meta', requestId: req.requestId, privacy: payload.privacy }) + '\n');
      res.write(JSON.stringify({ type: 'result', result: payload.result, meta: payload.meta }) + '\n');
      res.end();
      return;
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

api.post('/alternatives', async (req, res, next) => {
  try {
    const input = validateTransformBody(req.body);
    const started = Date.now();
    const alternatives = await alternativesWithProvider(input);
    logger.info('alternatives.complete', {
      requestId: req.requestId,
      count: alternatives.length,
      inputChars: input.text.length,
      latencyMs: Date.now() - started,
    });
    res.json({
      ok: true,
      requestId: req.requestId,
      alternatives,
      privacy: { mode: privacyPolicy.mode, stored: false, trainedOn: false },
    });
  } catch (err) {
    next(err);
  }
});
