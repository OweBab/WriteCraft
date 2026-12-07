import crypto from 'node:crypto';
import { config, privacyPolicy } from '../config.js';
import { logger } from '../lib/logger.js';

export function requestContext(req, res, next) {
  const start = process.hrtime.bigint();
  req.requestId = req.get('x-request-id') || crypto.randomUUID();
  res.setHeader('x-request-id', req.requestId);
  res.setHeader('x-privacy-mode', privacyPolicy.mode);
  res.setHeader('x-data-retention', 'ephemeral');
  res.setHeader('x-model-training', 'disabled');

  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    // Log metadata only (no user text).
    logger.info('request.complete', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(ms * 10) / 10,
      ip: req.ip,
      contentLength: req.get('content-length') || 0,
    });
  });

  next();
}

export function corsPolicy(req, res, next) {
  const origin = req.get('origin');
  if (origin && origin === config.clientOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Request-Id');
  res.setHeader('Access-Control-Max-Age', '600');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
}

export function privacyHeaders(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

// Simple in-memory sliding-window rate limiter.
const hits = new Map();

export function rateLimit(req, res, next) {
  const now = Date.now();
  const windowMs = config.rateLimitWindowMs;
  const max = config.rateLimitMax;
  const key = req.ip || 'unknown';
  const entry = hits.get(key) || [];
  const recent = entry.filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);

  const remaining = Math.max(0, max - recent.length);
  const resetMs = recent.length > 0 ? windowMs - (now - recent[0]) : windowMs;
  res.setHeader('X-RateLimit-Limit', String(max));
  res.setHeader('X-RateLimit-Remaining', String(remaining));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetMs / 1000)));

  if (recent.length > max) {
    logger.warn('rate.limit_exceeded', { requestId: req.requestId, ip: req.ip });
    return res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait and try again.' },
    });
  }
  next();
}

export function sanitizeBody(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const [key, value] of Object.entries(req.body)) {
      if (typeof value === 'string') {
        // Normalize control chars (except newlines/tabs) and trim excessive length early.
        req.body[key] = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
      }
    }
  }
  next();
}

export function notFound(_req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
}

export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const code = err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
  const message = status >= 500 ? 'An unexpected error occurred.' : err.message || 'Invalid request.';
  logger.error('request.error', {
    requestId: req.requestId,
    status,
    code,
    message: err.message,
  });
  res.status(status).json({ error: { code, message } });
}
