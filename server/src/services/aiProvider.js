import { config } from '../config.js';
import { compileTransformPrompt, extractDelimitedText } from './promptCompiler.js';

/**
 * Provider abstraction. External API keys stay server-side.
 * "local" provider is deterministic and safe (no new facts).
 */

function normalizeText(text) {
  return String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

function localTransform({ text, controls }) {
  let refined = normalizeText(text);
  const notes = ['Deterministic local server transform (no external model call).'];

  if (controls.fixSpacing !== false) {
    const before = refined;
    refined = refined
      .replace(/[ \t]+/g, ' ')
      .replace(/ \n/g, '\n')
      .replace(/\n /g, '\n')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/([,.!?;:])([A-Za-z0-9])/g, '$1 $2')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (before !== refined) notes.push('Fixed spacing and punctuation.');
  }

  if (controls.intensity === 'proofread') {
    return { refined, notes: [...notes, 'Proofread mode: cleanup only.'], provider: 'local' };
  }

  if (controls.removeFillers !== false) {
    const before = refined;
    refined = refined
      .replace(/\b(in order to)\b/gi, 'to')
      .replace(/\b(due to the fact that)\b/gi, 'because')
      .replace(/\b(at this point in time)\b/gi, 'now')
      .replace(/\b(in the event that)\b/gi, 'if')
      .replace(/\b(for the purpose of)\b/gi, 'for')
      .replace(/\b(a large number of)\b/gi, 'many');
    if (controls.length === 'concise' || controls.sentenceStructure === 'short' || controls.intensity === 'rewrite' || controls.intensity === 'reimagine') {
      refined = refined.replace(/\b(very|really|basically|actually|just)\s+/gi, '');
    }
    if (before !== refined) notes.push('Removed common filler phrases.');
  }

  notes.push('No new facts or claims were added.');
  return { refined, notes, provider: 'local' };
}

function localAlternatives({ text, controls }) {
  const base = localTransform({ text, controls }).refined;
  const variants = [base];
  if (base.endsWith('.')) variants.push(base.slice(0, -1));
  const compact = base.replace(/\n\n+/g, '\n').trim();
  if (compact && compact !== base) variants.push(compact);
  return [...new Set(variants)].filter(Boolean).slice(0, 3).map((refined, i) => ({
    id: `alt_${i + 1}`,
    refined,
    note: i === 0 ? 'Primary local suggestion.' : 'Safe formatting variant.',
  }));
}

export async function transformWithProvider(input) {
  const compiled = compileTransformPrompt(input);
  const provider = config.aiProvider;

  // Placeholder for real providers - keys remain server-side only.
  // The compiled prompt is the single source of truth for model behavior.
  if (provider === 'openai') {
    if (!config.openAiApiKey) {
      const err = new Error('OPENAI_API_KEY is not configured on the server.');
      err.status = 503;
      err.code = 'PROVIDER_NOT_CONFIGURED';
      throw err;
    }
    // Adapter placeholder: would send compiled.systemPrompt + compiled.userPrompt
    // and parse with extractDelimitedText().
    void extractDelimitedText;
    const err = new Error('OpenAI provider adapter is not enabled in this build.');
    err.status = 501;
    err.code = 'PROVIDER_NOT_IMPLEMENTED';
    throw err;
  }

  if (provider === 'anthropic') {
    if (!config.anthropicApiKey) {
      const err = new Error('ANTHROPIC_API_KEY is not configured on the server.');
      err.status = 503;
      err.code = 'PROVIDER_NOT_CONFIGURED';
      throw err;
    }
    const err = new Error('Anthropic provider adapter is not enabled in this build.');
    err.status = 501;
    err.code = 'PROVIDER_NOT_IMPLEMENTED';
    throw err;
  }

  const result = localTransform({ ...input, controls: compiled.controls });
  return { ...result, compiled };
}

export async function alternativesWithProvider(input) {
  const compiled = compileTransformPrompt(input);
  return { alternatives: localAlternatives({ ...input, controls: compiled.controls }), compiled };
}
