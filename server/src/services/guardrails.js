/**
 * Meaning-preservation guardrails (pre/post processing).
 * Lightweight, deterministic heuristics. No external calls.
 */

function unique(items, limit = 24) {
  return [...new Set(items.filter(Boolean))].slice(0, limit);
}

export function extractPreservationAnchors(text = '') {
  const source = String(text);

  const numbers = unique(
    source.match(/\b\d[\d,]*(?:\.\d+)?(?:%|ms|s|sec|min|h|kb|mb|gb|tb|°c|°f)?\b/gi) || [],
    24,
  );

  // Proper nouns / named entities (simple heuristic: capitalized tokens/phrases not at sentence start only is hard;
  // we include capitalized phrases and keep small list).
  const properNouns = unique(
    (source.match(/\b(?:[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})\b/g) || [])
      .filter((w) => !['I', 'The', 'A', 'An', 'In', 'On', 'At', 'For', 'And', 'But', 'Or', 'If', 'When', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].includes(w)),
    24,
  );

  const negations = unique(
    (source.match(/\b(?:not|no|never|none|nothing|nobody|nowhere|can't|cannot|won't|don't|doesn't|didn't|isn't|aren't|wasn't|weren't|without)\b/gi) || []),
    16,
  );

  const conditionals = unique(
    (source.match(/\b[^.!?\n]*(?:\bif\b|\bunless\b|\bwhen\b|\bwhenever\b|\bprovided that\b|\bas long as\b|\bonly if\b)[^.!?\n]*/gi) || [])
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter((s) => s.length >= 12 && s.length <= 160),
    8,
  );

  return { numbers, properNouns, negations, conditionals };
}

export function buildPreservationInstructions(text = '') {
  const a = extractPreservationAnchors(text);
  const lines = [
    '## Preservation anchors (must be preserved)',
    '- Preserve all numbers, dates, units, percentages, and measurements exactly unless the source already changes them.',
    '- Preserve proper nouns and named entities exactly.',
    '- Preserve negations and conditional meaning (if/unless/only if/when) exactly; do not invert logic.',
  ];
  if (a.numbers.length) lines.push(`- Numbers/units found in source: ${a.numbers.join(', ')}`);
  if (a.properNouns.length) lines.push(`- Named entities to preserve: ${a.properNouns.join(', ')}`);
  if (a.negations.length) lines.push(`- Negation markers present: ${a.negations.join(', ')}`);
  if (a.conditionals.length) lines.push(`- Conditional clauses to preserve: ${a.conditionals.map((c) => `"${c}"`).join(' | ')}`);
  return { anchors: a, text: lines.join('\n') };
}

function wordCount(text = '') {
  const t = String(text).trim();
  return t ? t.split(/\s+/).length : 0;
}

function sentenceCount(text = '') {
  const t = String(text).trim();
  if (!t) return 0;
  return (t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).filter((s) => s.trim()).length;
}

export function stripConversationalArtifacts(text = '') {
  let out = String(text || '').trim();
  out = out.replace(/^```(?:text|markdown)?\s*/i, '').replace(/```$/i, '').trim();
  out = out.replace(/^(here(?:'s| is)\s+(?:your|the)\s+[^:\n]+:\s*)/i, '').trim();
  out = out.replace(/^(rewritten\s+text\s*:?\s*)/i, '').trim();
  out = out.replace(/^(sure[,!]?\s*)/i, '').trim();
  return out.trim();
}

export function validateOutput({ source, refined, controls }) {
  const warnings = [];
  const srcWords = wordCount(source);
  const outWords = wordCount(refined);
  const ratio = srcWords === 0 ? 1 : outWords / srcWords;

  const length = controls?.length || 'maintain';
  if (length === 'concise' && ratio > 0.98) warnings.push('Length check: output is not much shorter than the source for a Concise target.');
  if (length === 'maintain' && (ratio < 0.75 || ratio > 1.35)) warnings.push('Length check: output length drifted noticeably from the source.');
  if (length === 'expanded' && ratio < 1.05) warnings.push('Length check: output is not expanded for an Expanded target.');

  const anchors = extractPreservationAnchors(source);
  const missingNumbers = anchors.numbers.filter((n) => !refined.includes(n));
  if (missingNumbers.length) warnings.push(`Check numbers/units: some source values were not found (${missingNumbers.slice(0, 6).join(', ')}).`);

  const srcNeg = (source.match(/\b(not|never|no|cannot|can't|won't|don't|doesn't|didn't|isn't|aren't)\b/gi) || []).length;
  const outNeg = (refined.match(/\b(not|never|no|cannot|can't|won't|don't|doesn't|didn't|isn't|aren't)\b/gi) || []).length;
  if (srcNeg > 0 && outNeg === 0) warnings.push('Check negations: source contains negation but output contains none.');

  const srcSent = sentenceCount(source);
  const outSent = sentenceCount(refined);
  const semanticDrift = {
    flagged: (controls?.intensity === 'rewrite' || controls?.intensity === 'reimagine') && (Math.abs(outSent - srcSent) >= 2 || ratio < 0.6 || ratio > 1.6),
    sourceSentences: srcSent,
    outputSentences: outSent,
    sourceWords: srcWords,
    outputWords: outWords,
    ratio: Math.round(ratio * 100) / 100,
  };
  if (semanticDrift.flagged) warnings.push('Semantic-drift check: heavy rewrite changed structure/length significantly—please review meaning.');

  return { warnings, semanticDrift, anchors };
}
