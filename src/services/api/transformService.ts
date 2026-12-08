import type { TransformRequest, TransformResult, TextVersion, ValidationResult } from '../../features/writing/types.ts';
import { buildTransformPlan } from './promptBuilder.ts';

interface StreamOptions {
  onDelta?: (full: string) => void;
}

interface VariationResult {
  versions: TextVersion[];
  notes: string[];
}

/**
 * Frontend transform service.
 * Tries server SSE/JSON API first (Step 12 pipeline), falls back to local deterministic mode.
 */

function localTransform(request: TransformRequest): TransformResult {
  const { text, controls } = request;
  const plan = buildTransformPlan(controls);
  const style = plan.style;
  const tone = plan.tone;
  let refined = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const notes: string[] = [];
  const isProofread = controls.intensity === 'proofread';
  const isPolish = controls.intensity === 'polish';
  const isRewrite = controls.intensity === 'rewrite';
  const isReimagine = controls.intensity === 'reimagine';
  const allowPhrasing = !isProofread;
  const allowStrongerEdits = isRewrite || isReimagine;
  const toneActive = !controls.preserveOriginalTone;

  notes.push(`Style: ${style.label} (${style.category}).`);
  notes.push(toneActive ? `Tone: ${tone.label}.` : 'Tone: Original tone preserved (locked).');
  notes.push(`Intensity: ${controls.intensity}.`);
  notes.push(plan.compatibilityHint);

  if (controls.fixSpacing || isProofread) {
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

  if (isProofread) {
    notes.push('Proofread mode: applied strict cleanup only (no phrasing or tone changes).');
    notes.push('Deterministic local edit: no new facts or claims were added.');
    return { original: text, refined: refined.trim(), notes, createdAt: new Date().toISOString() };
  }

  if (allowPhrasing && controls.removeFillers) {
    const before = refined;
    refined = refined
      .replace(/\b(in order to)\b/gi, 'to')
      .replace(/\b(due to the fact that)\b/gi, 'because')
      .replace(/\b(at this point in time)\b/gi, 'now')
      .replace(/\b(a large number of)\b/gi, 'many');
    if (controls.length === 'concise' || allowStrongerEdits || controls.sentenceStructure === 'short') {
      refined = refined.replace(/\b(very|really|basically|actually|just)\s+/gi, '');
    }
    if (before !== refined) notes.push('Removed common filler phrases.');
  }

  if (toneActive && allowPhrasing && (tone.value === 'confident' || tone.value === 'direct' || style.id === 'journalistic')) {
    const before = refined;
    refined = refined.replace(/\b(I think|I feel like|maybe|perhaps|pretty soon)\s*/gi, (m) => (/pretty soon/i.test(m) ? 'soon ' : '')).replace(/\s{2,}/g, ' ');
    if (before !== refined) notes.push('Reduced hesitant wording for a clearer voice.');
  }

  if (controls.length === 'concise') notes.push('Concise target set (~25% shorter). Local mode trims safe filler only.');
  if (controls.length === 'expanded') notes.push('Expanded target set (~25% longer). Local mode will not add new facts.');
  if (isReimagine) notes.push('Reimagine mode: strongest safe local restyling.');
  else if (isRewrite) notes.push('Rewrite mode: stronger phrasing/structure cleanup.');
  else if (isPolish) notes.push('Polish mode: light phrasing improvements.');
  notes.push('Deterministic local edit: no new facts or claims were added.');

  return { original: text, refined: refined.trim(), notes, createdAt: new Date().toISOString() };
}

async function parseSSE(response: Response, onDelta?: (full: string) => void): Promise<any> {
  if (!response.body) return await response.json();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let donePayload: any = null;

  const processBlock = (block: string) => {
    const lines = block.split('\n');
    let event = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    const data = JSON.parse(dataLines.join('\n'));
    if (event === 'delta') onDelta?.(data.full ?? '');
    if (event === 'done') donePayload = data;
    if (event === 'error') throw new Error(data?.error?.message || 'Transform failed.');
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() || '';
    for (const block of blocks) {
      if (block.trim()) processBlock(block);
    }
  }
  if (buffer.trim()) processBlock(buffer);
  return donePayload;
}

function normalizeErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'Something went wrong while refining the text.';
}

export async function transformText(request: TransformRequest, opts: StreamOptions = {}): Promise<TransformResult> {
  // Try server streaming API first.
  try {
    const res = await fetch('/api/transform?stream=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      body: JSON.stringify({ text: request.text, controls: request.controls }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      const message = data?.error?.message || `Server error (${res.status}).`;
      // For config/rate/validation errors, surface them; for network/server absence fall back below.
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 429 || res.status === 503) {
        throw new Error(message);
      }
      throw new Error(message);
    }

    const payload = await parseSSE(res, opts.onDelta);
    if (!payload?.result) throw new Error('Invalid server response.');
    return {
      original: request.text,
      refined: payload.result.refined || '',
      notes: payload.result.notes || [],
      createdAt: new Date().toISOString(),
      ...(payload.validation ? { validation: payload.validation as ValidationResult } : {}),
    };
  } catch (err) {
    // Fall back to local mode when server is unavailable (static hosting/offline).
    const msg = normalizeErrorMessage(err);
    const isServerUnavailable = /Failed to fetch|NetworkError|ECONNREFUSED|Load failed/i.test(msg);
    if (!isServerUnavailable) {
      // Real server-side error (rate limit, invalid key, validation) — show it.
      // But if it's a generic server error in dev, still fall back.
      if (/Server error|Invalid server response/i.test(msg)) {
        return localTransform(request);
      }
      throw err instanceof Error ? err : new Error(msg);
    }
    const local = localTransform(request);
    if (opts.onDelta) opts.onDelta(local.refined);
    return local;
  }
}

export async function generateVariations(request: TransformRequest, count = 3): Promise<VariationResult> {
  try {
    const res = await fetch('/api/transform/variations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: request.text, controls: request.controls, count }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error?.message || `Server error (${res.status}).`);
    }
    const data = await res.json();
    const versions = (data.versions || []).map((v: any, i: number) => ({
      id: v.id || `v${i + 1}`,
      label: `Version ${i + 1}`,
      refined: v.refined || '',
      note: v.note,
      validation: v.validation,
    }));
    return { versions, notes: ['Generated multiple variations using the same settings.'] };
  } catch (err) {
    const msg = normalizeErrorMessage(err);
    const isServerUnavailable = /Failed to fetch|NetworkError|ECONNREFUSED|Load failed/i.test(msg);
    if (!isServerUnavailable && !/Server error/i.test(msg)) throw err instanceof Error ? err : new Error(msg);

    // Local fallback: create small deterministic variants.
    const base = localTransform(request).refined;
    const v2 = base.replace(/\b(very|really|actually)\s+/gi, '').trim();
    const v3 = base.replace(/;\s*/g, '. ').trim();
    const uniq = [...new Set([base, v2, v3].filter(Boolean))];
    return {
      versions: uniq.slice(0, count).map((refined, i) => ({ id: `v${i + 1}`, label: `Version ${i + 1}`, refined, note: i === 0 ? 'Primary version' : 'Local variation' })),
      notes: ['Server unavailable — generated local variations.'],
    };
  }
}
