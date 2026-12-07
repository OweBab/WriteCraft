import { createApp } from './app.js';
import { config } from './config.js';
import { logger } from './lib/logger.js';

const app = createApp();

app.listen(config.port, () => {
  logger.info('server.start', {
    port: config.port,
    env: process.env.NODE_ENV || 'development',
    provider: config.aiProvider,
    privacyMode: config.privacyMode,
  });
  console.log(`WriteCraft server listening on http://localhost:${config.port}`);
});
