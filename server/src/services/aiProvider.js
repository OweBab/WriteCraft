import crypto from 'node:crypto';
import { config } from '../config.js';
import { compileTransformPrompt, extractDelimitedText } from './promptCompiler.js';
import { stripConversationalArtifacts, validateOutput } from './guardrails.js';

/**
 * Provider abstraction. External API keys stay server-side.
 * Supports local deterministic mode and OpenAI-compatible API streaming.
 */

function normalizeText(text) {
  return String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const responseCache = new Map();
const CACHE_MAX = 100;
function cacheKey(input, compiled) {
  const payload = JSON.stringify({ t: input.text, c: compiled.controls, v: compiled.version, p: config.aiProvider });
  return crypto.createHash('sha256').update(payload).digest('hex');
}
function cacheGet(key) { return responseCache.get(key) || null; }
function cacheSet(key, value) {
  if (responseCache.size >= CACHE_MAX) {
    const first = responseCache.keys().next().value;
    if (first) responseCache.delete(first);
  }
  responseCache.set(key, value);
}

function estimateTokens(text = '') {
  // Rough heuristic: ~4 chars/token in English.
  return Math.ceil(String(text).length / 4);
}

export function computeTokenBudget({ text, controls }) {
  const inputTokens = estimateTokens(text);
  const length = controls?.length || 'maintain';
  const multiplier = length === 'concise' ? 0.85 : length === 'expanded' ? 1.5 : 1.15;
  const min = 96;
  const max = 1800;
  const target = Math.round(Math.max(min, Math.min(max, inputTokens * multiplier + 80)));
  return { inputTokens, maxOutputTokens: target };
}

export function computeSampling(controls = {}) {
  const intensity = controls.intensity || 'polish';
  // Dialed down near zero for strict proofreading, slightly raised for creative rewrites.
  const byIntensity = {
    proofread: { temperature: 0.0, top_p: 1.0 },
    polish: { temperature: 0.2, top_p: 0.9 },
    rewrite: { temperature: 0.5, top_p: 0.92 },
    reimagine: { temperature: 0.8, top_p: 0.95 },
  };
  const base = byIntensity[intensity] || byIntensity.polish;
  // Slight nudge for creative style (still bounded).
  if (controls.style === 'creative' && intensity !== 'proofread') {
    return { temperature: Math.min(0.9, base.temperature + 0.1), top_p: base.top_p };
  }
  return base;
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

function normalizeProviderError(err, status) {
  const message = String(err?.message || 'AI provider error.');
  if (status === 401 || status === 403) return { status: 401, code: 'INVALID_API_KEY', message: 'The AI provider API key is invalid or unauthorized.' };
  if (status === 429) return { status: 429, code: 'PROVIDER_RATE_LIMIT', message: 'The AI provider rate limit was reached. Please wait a moment and try again.' };
  if (status === 400 && /context|token|length/i.test(message)) return { status: 400, code: 'CONTEXT_LIMIT', message: 'This text is too long for the selected model/context limit. Try shortening the input.' };
  if (status >= 500) return { status: 502, code: 'PROVIDER_UNAVAILABLE', message: 'The AI provider is temporarily unavailable. Please try again.' };
  return { status: status || 500, code: 'PROVIDER_ERROR', message: 'The AI provider request failed.' };
}

async function fetchWithBackoff(url, options, { retries = 2, baseDelay = 400 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;
      const body = await res.text().catch(() => '');
      const transient = res.status === 429 || (res.status >= 500 && res.status <= 504);
      if (transient && attempt < retries) {
        const retryAfter = Number(res.headers.get('retry-after'));
        const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : baseDelay * Math.pow(2, attempt);
        await sleep(delay);
        continue;
      }
      const err = new Error(body || `Provider HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    } catch (err) {
      lastErr = err;
      const transient = err?.name === 'AbortError' || err?.name === 'FetchError' || /network|timeout|ECONN|ETIMEDOUT/i.test(String(err?.message));
      if (transient && attempt < retries) {
        await sleep(baseDelay * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function postProcess({ source, refined, controls }) {
  const cleaned = stripConversationalArtifacts(extractDelimitedText(refined));
  const validation = validateOutput({ source, refined: cleaned, controls });
  return { refined: cleaned, validation };
}

async function* streamLocalText(text) {
  // Simulate token streaming for local mode so SSE pipeline works end-to-end.
  const parts = String(text).match(/\S+\s*/g) || [String(text)];
  for (const part of parts) {
    await sleep(12);
    yield part;
  }
}

async function transformOpenAIStream({ compiled, input, onDelta }) {
  const url = (config.openAiBaseUrl || 'https://api.openai.com/v1') + '/chat/completions';
  const budget = computeTokenBudget({ text: input.text, controls: compiled.controls });
  const sampling = computeSampling(compiled.controls);
  const body = {
    model: config.openAiModel || 'gpt-4o-mini',
    temperature: sampling.temperature,
    top_p: sampling.top_p,
    max_tokens: budget.maxOutputTokens,
    stream: true,
    messages: [
      { role: 'system', content: compiled.systemPrompt },
      { role: 'user', content: compiled.userPrompt },
    ],
  };

  const res = await fetchWithBackoff(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.openAiApiKey}`,
    },
    body: JSON.stringify(body),
  }, { retries: 2 });

  if (!res.body) {
    const text = await res.text();
    return { text, budget, sampling };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content || '';
        if (delta) {
          full += delta;
          onDelta?.(delta, full);
        }
      } catch {
        // ignore malformed stream line
      }
    }
  }
  return { text: full, budget, sampling };
}

export async function transformWithProvider(input, { onDelta } = {}) {
  const compiled = compileTransformPrompt(input);
  const provider = config.aiProvider;
  const budget = computeTokenBudget({ text: input.text, controls: compiled.controls });
  const sampling = computeSampling(compiled.controls);
  const key = cacheKey(input, compiled);
  const cached = cacheGet(key);
  if (cached) {
    if (onDelta) onDelta(cached.refined, cached.refined);
    return { ...cached, meta: { ...(cached.meta || {}), cached: true } };
  }

  try {
    if (provider === 'openai') {
      if (!config.openAiApiKey) {
        const err = new Error('OPENAI_API_KEY is not configured on the server.');
        err.status = 503; err.code = 'PROVIDER_NOT_CONFIGURED'; throw err;
      }
      const out = await transformOpenAIStream({ compiled, input, onDelta });
      const processed = postProcess({ source: input.text, refined: out.text, controls: compiled.controls });
      const result = {
        refined: processed.refined,
        notes: ['External model output post-processed for source fidelity.'],
        provider: 'openai',
        compiled,
        validation: processed.validation,
        meta: { budget: out.budget || budget, sampling: out.sampling || sampling },
      };
      cacheSet(key, result);
      return result;
    }

    if (provider === 'anthropic') {
      if (!config.anthropicApiKey) {
        const err = new Error('ANTHROPIC_API_KEY is not configured on the server.');
        err.status = 503; err.code = 'PROVIDER_NOT_CONFIGURED'; throw err;
      }
      const err = new Error('Anthropic provider adapter is not enabled in this build.');
      err.status = 501; err.code = 'PROVIDER_NOT_IMPLEMENTED'; throw err;
    }

    const result = localTransform({ ...input, controls: compiled.controls });
    // Simulated streaming for local provider
    if (onDelta) {
      let full = '';
      for await (const chunk of streamLocalText(result.refined)) {
        full += chunk;
        onDelta(chunk, full);
      }
    }
    const processed = postProcess({ source: input.text, refined: result.refined, controls: compiled.controls });
    const finalResult = {
      ...result,
      refined: processed.refined,
      compiled,
      validation: processed.validation,
      meta: { budget, sampling },
    };
    cacheSet(key, finalResult);
    return finalResult;
  } catch (err) {
    if (err?.code && err?.status) throw err;
    const norm = normalizeProviderError(err, err?.status);
    const e = new Error(norm.message);
    e.status = norm.status;
    e.code = norm.code;
    throw e;
  }
}

export async function alternativesWithProvider(input, { count = 3 } = {}) {
  const compiled = compileTransformPrompt(input);
  // Multi-version generation: produce distinct safe variants.
  // For local provider, generate deterministic variants by applying different safe passes.
  const base = localTransform({ ...input, controls: compiled.controls }).refined;
  const variants = [];
  const seen = new Set();

  const candidates = [
    { id: 'v1', note: 'Primary version.', text: base },
    { id: 'v2', note: 'More compact phrasing.', text: base.replace(/\b(in order to)\b/gi, 'to').replace(/\b(very|really|actually)\s+/gi, '') },
    { id: 'v3', note: 'Alternate sentence pacing.', text: base.replace(/;\s*/g, '. ').replace(/\.\s+/g, (m, i) => (i % 40 < 20 ? '. ' : '. ')) },
  ];

  for (const c of candidates) {
    const processed = postProcess({ source: input.text, refined: c.text, controls: compiled.controls });
    const key = processed.refined.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    variants.push({ id: c.id, refined: processed.refined, note: c.note, validation: processed.validation });
    if (variants.length >= count) break;
  }

  // Ensure at least one
  if (variants.length === 0) {
    const processed = postProcess({ source: input.text, refined: base, controls: compiled.controls });
    variants.push({ id: 'v1', refined: processed.refined, note: 'Primary version.', validation: processed.validation });
  }

  return { alternatives: variants, compiled, meta: { count: variants.length } };
}

function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function ensurePunct(s, original) {
  const o = String(original).trim();
  const end = o.match(/[.!?]$/)?.[0] || '';
  let out = String(s).trim();
  if (!out) return out;
  if (end && !/[.!?]$/.test(out)) out += end;
  if (o && /^[A-Z]/.test(o)) out = capFirst(out);
  return out;
}

export async function sentenceAlternativesWithProvider(input) {
  const { text, sentence, contextBefore = '', contextAfter = '', controls = {} } = input;
  const src = String(sentence || text || '').trim();
  if (!src) return { alternatives: [], compiled: compileTransformPrompt({ text: '', controls }) };
  const compiled = compileTransformPrompt({ text: src, controls });

  // Local deterministic sentence alternatives (safe). External model can replace later.
  const base = localTransform({ text: src, controls: compiled.controls }).refined;
  const direct = base.replace(/\b(I think|maybe|perhaps|kind of|sort of)\b\s*/gi, '').replace(/\s{2,}/g, ' ').trim();
  const smoother = base.replace(/;\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
  const formal = base
    .replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/\bdon't\b/g, 'do not')
    .replace(/\bI'm\b/g, 'I am').replace(/\bit's\b/g, 'it is').replace(/\bwe're\b/g, 'we are');
  const punchier = direct.replace(/\b(very|really|actually|basically|just)\s+/gi, '').replace(/\b(in order to)\b/gi, 'to').trim();

  const candidates = [
    { tag: 'Balanced', text: base },
    { tag: 'More direct', text: direct },
    { tag: 'Smoother flow', text: smoother },
    { tag: 'More formal', text: formal },
    { tag: 'Punchier', text: punchier },
  ];

  const seen = new Set();
  const alternatives = [];
  for (const c of candidates) {
    const cleaned = ensurePunct(stripConversationalArtifacts(c.text), src);
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    alternatives.push({ id: `s${alternatives.length + 1}`, tag: c.tag, refined: cleaned });
    if (alternatives.length >= 5) break;
  }
  if (alternatives.length === 0) alternatives.push({ id: 's1', tag: 'Original', refined: src });

  return { alternatives, compiled, context: { before: contextBefore, after: contextAfter } };
}
