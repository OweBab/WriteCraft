import { config } from '../config.js';

const levels = { error: 0, warn: 1, info: 2, debug: 3 };
const threshold = levels[config.logLevel] ?? levels.info;

function emit(level, event, data = {}) {
  if ((levels[level] ?? 99) > threshold) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...data,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else console.log(line);
}

export const logger = {
  error: (event, data) => emit('error', event, data),
  warn: (event, data) => emit('warn', event, data),
  info: (event, data) => emit('info', event, data),
  debug: (event, data) => emit('debug', event, data),
};
