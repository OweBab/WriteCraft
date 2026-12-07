import express from 'express';
import cors from 'cors';
import { config, privacyPolicy } from './config.js';
import { api } from './routes/api.js';
import { corsPolicy, errorHandler, notFound, privacyHeaders, rateLimit, requestContext, sanitizeBody } from './middleware/security.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestContext);
  app.use(privacyHeaders);
  app.use(corsPolicy);
  // CORS package as fallback/standard handling (origin checked above too)
  app.use(cors({ origin: config.clientOrigin, methods: ['GET', 'POST', 'OPTIONS'] }));
  app.use(express.json({ limit: '64kb' }));
  app.use(sanitizeBody);
  app.use(rateLimit);

  app.get('/', (_req, res) => {
    res.json({ service: 'writecraft-server', ok: true, privacy: privacyPolicy });
  });

  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
