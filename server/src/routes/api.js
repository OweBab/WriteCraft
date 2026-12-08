import { Router } from 'express';
import { config, privacyPolicy } from '../config.js';
import { alternativesWithProvider, sentenceAlternativesWithProvider, transformWithProvider } from '../services/aiProvider.js';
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
  if (controls && controls.customInstructions !== undefined && typeof controls.customInstructions !== 'string') {
    throw badRequest('`controls.customInstructions` must be a string when provided.');
  }
  if (controls && typeof controls.customInstructions === 'string' && controls.customInstructions.length > 500) {
    throw badRequest('`controls.customInstructions` is too long (max 500 characters).');
  }
  return { text, controls: controls || {} };
}

function safeCompiled(compiled) {
  if (!compiled) return undefined;
  return {
    version: compiled.version,
    controls: compiled.controls,
    systemPrompt: compiled.systemPrompt,
    outputSchema: compiled.outputSchema,
    preservation: compiled.preservation,
  };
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

api.get('/sync/status', (_req, res) => {
  res.json({
    ok: true,
    sync: { enabled: false, mode: 'local-only', provider: null, message: 'Cloud sync/auth database is not configured. App runs in local-first mode.' },
  });
});

function wantsSSE(req) {
  const accept = (req.get('accept') || '').toLowerCase();
  return req.query.stream === '1' || accept.includes('text/event-stream');
}

function writeSSE(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

api.post('/transform', async (req, res, next) => {
  try {
    const input = validateTransformBody(req.body);
    const started = Date.now();
    const stream = wantsSSE(req);

    if (stream) {
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let final;
      try {
        final = await transformWithProvider(input, {
          onDelta: (delta, full) => {
            writeSSE(res, 'delta', { delta, full });
          },
        });
      } catch (err) {
        writeSSE(res, 'error', { error: { code: err.code || 'TRANSFORM_FAILED', message: err.message || 'Transform failed.' } });
        res.end();
        return;
      }

      const payload = {
        ok: true,
        requestId: req.requestId,
        originalLength: input.text.length,
        result: {
          refined: final.refined,
          notes: final.notes || [],
          provider: final.provider,
        },
        validation: final.validation,
        compiled: safeCompiled(final.compiled),
        privacy: { mode: privacyPolicy.mode, stored: false, trainedOn: false },
        meta: { ...(final.meta || {}), latencyMs: Date.now() - started },
      };
      writeSSE(res, 'done', payload);
      res.end();
      logger.info('transform.complete', {
        requestId: req.requestId,
        provider: final.provider,
        inputChars: input.text.length,
        outputChars: (final.refined || '').length,
        latencyMs: payload.meta.latencyMs,
        streamed: true,
      });
      return;
    }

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
      validation: result.validation,
      compiled: safeCompiled(result.compiled),
      privacy: { mode: privacyPolicy.mode, stored: false, trainedOn: false },
      meta: { ...(result.meta || {}), latencyMs: Date.now() - started },
    };

    logger.info('transform.complete', {
      requestId: req.requestId,
      provider: result.provider,
      inputChars: input.text.length,
      outputChars: (result.refined || '').length,
      latencyMs: payload.meta.latencyMs,
      streamed: false,
    });

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

async function handleVariations(req, res, next) {
  try {
    const input = validateTransformBody(req.body);
    const started = Date.now();
    const count = Math.max(1, Math.min(3, Number(req.body?.count) || 3));
    const out = await alternativesWithProvider(input, { count });
    logger.info('alternatives.complete', {
      requestId: req.requestId,
      count: out.alternatives.length,
      inputChars: input.text.length,
      latencyMs: Date.now() - started,
      promptVersion: out.compiled?.version,
    });
    res.json({
      ok: true,
      requestId: req.requestId,
      versions: out.alternatives,
      alternatives: out.alternatives, // backward compat
      compiled: safeCompiled(out.compiled),
      privacy: { mode: privacyPolicy.mode, stored: false, trainedOn: false },
      meta: { ...(out.meta || {}), latencyMs: Date.now() - started },
    });
  } catch (err) {
    next(err);
  }
}

api.post('/alternatives', handleVariations);
api.post('/transform/variations', handleVariations);

api.post('/alternatives/sentence', async (req, res, next) => {
  try {
    const body = req.body || {};
    const sentence = typeof body.sentence === 'string' ? body.sentence : (typeof body.text === 'string' ? body.text : '');
    if (!sentence.trim()) throw badRequest('`sentence` is required.');
    if (sentence.length > 1200) throw badRequest('`sentence` is too long.');
    const contextBefore = typeof body.contextBefore === 'string' ? body.contextBefore.slice(0, 400) : '';
    const contextAfter = typeof body.contextAfter === 'string' ? body.contextAfter.slice(0, 400) : '';
    const controls = (body.controls && typeof body.controls === 'object') ? body.controls : {};
    const out = await sentenceAlternativesWithProvider({ sentence, contextBefore, contextAfter, controls });
    res.json({
      ok: true,
      requestId: req.requestId,
      alternatives: out.alternatives,
      compiled: safeCompiled(out.compiled),
      privacy: { mode: privacyPolicy.mode, stored: false, trainedOn: false },
    });
  } catch (err) {
    next(err);
  }
});
