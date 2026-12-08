/**
 * Dynamic Prompt Compiler
 * Translates UI controls into a deterministic system prompt + user payload.
 * No user text is logged by this module.
 */
import { buildPreservationInstructions } from './guardrails.js';

const STYLE_RULES = {
  academic: {
    label: 'Academic',
    rules: [
      'Use formal, objective phrasing and clear logical transitions.',
      'Prefer precise claims and disciplined structure suitable for essays/research.',
      'Avoid casual slang and unnecessary contractions.',
    ],
  },
  business: {
    label: 'Business',
    rules: [
      'Use clear, professional, action-oriented workplace language.',
      'Make decisions, requests, and next steps easy to understand.',
      'Keep phrasing practical and respectful.',
    ],
  },
  casual: {
    label: 'Casual',
    rules: [
      'Use relaxed, natural everyday language.',
      'Keep syntax easy and approachable.',
      'Avoid stiff or overly formal phrasing.',
    ],
  },
  simple: {
    label: 'Simple',
    rules: [
      'Use plain language and familiar words.',
      'Minimize jargon and complexity.',
      'Make meaning immediately clear.',
    ],
  },
  creative: {
    label: 'Creative',
    rules: [
      'Allow expressive wording and vivid but controlled cadence.',
      'Use tasteful imagery only when it does not alter meaning.',
      'Preserve the original message and facts.',
    ],
  },
  journalistic: {
    label: 'Journalistic',
    rules: [
      'Lead with clarity and factual phrasing.',
      'Prefer active voice and concise, concrete sentences.',
      'Avoid hype, bias, and unnecessary commentary.',
    ],
  },
  technical: {
    label: 'Technical',
    rules: [
      'Use precise, unambiguous, domain-appropriate wording.',
      'Favor logical sequencing and consistency of terms.',
      'Do not add stylistic flourish that reduces clarity.',
    ],
  },
  conversational: {
    label: 'Conversational',
    rules: [
      'Use natural spoken rhythm while remaining coherent.',
      'Sound like a real person speaking clearly.',
      'Keep phrasing smooth and easy to follow.',
    ],
  },
};

const TONE_RULES = {
  neutral: 'Keep an even, balanced emotional temperature.',
  friendly: 'Sound warm and approachable without becoming informal noise.',
  professional: 'Sound polished, respectful, and workplace-appropriate.',
  confident: 'Sound direct and assured; remove hesitant language.',
  enthusiastic: 'Sound positive and energetic without exaggeration or hype.',
  diplomatic: 'Sound tactful and balanced, especially around sensitive points.',
  persuasive: 'Sound motivating and action-oriented without manipulative claims.',
  empathetic: 'Sound understanding and supportive while staying clear.',
  humorous: 'Use light, gentle wit only where it will not obscure meaning.',
  serious: 'Sound sober, focused, and appropriately weighty.',
  direct: 'Get to the point quickly with minimal cushioning.',
};

const VOCABULARY_RULES = {
  elementary: 'Vocabulary: Elementary/Accessible. Use short, familiar words and simple phrasing.',
  standard: 'Vocabulary: Standard. Use clear, everyday language with natural word choice.',
  advanced: 'Vocabulary: Advanced/Sophisticated. Use precise, nuanced vocabulary where it improves clarity.',
};

const STRUCTURE_RULES = {
  short: 'Sentence structure: Short, punchy statements. Prefer brief sentences and minimal clauses.',
  balanced: 'Sentence structure: Balanced variety. Mix sentence lengths for readability.',
  complex: 'Sentence structure: Complex, multi-clause constructions when clear; maintain readability.',
};

const LENGTH_RULES = {
  concise: 'Length target: Shorter (about 20–35% shorter). Eliminate filler, consolidate redundant clauses, tighten syntax, and preserve every core argument and data point.',
  maintain: 'Length target: Same length (close parity, roughly within +/-10% of source). Ideal for fixed-layout constraints.',
  expanded: 'Length target: Longer (about 20–35% longer). Enrich transitions, clarify implicit reasoning, and unpack dense statements naturally without hollow fluff or invented facts.',
};

const INTENSITY_RULES = {
  proofread: {
    label: 'Proofread',
    rules: [
      'Transformation intensity: PROOFREAD (strict).',
      'Only fix grammar, spelling, punctuation, capitalization, and spacing errors.',
      'FORBID synonym substitution except when required to correct an obvious grammatical error.',
      'FORBID sentence restructuring, reordering, tone shifts, or stylistic rewrites.',
      'Preserve the original wording as much as possible.',
    ],
  },
  polish: {
    label: 'Polish',
    rules: [
      'Transformation intensity: POLISH (light).',
      'Make light phrasing improvements for clarity and flow.',
      'Keep the original wording and sentence structure mostly intact.',
      'Do not substantially restructure the text.',
    ],
  },
  rewrite: {
    label: 'Rewrite',
    rules: [
      'Transformation intensity: REWRITE (substantial).',
      'Restructure sentences for flow, impact, and readability.',
      'Strengthen weak phrasing and active verbs where appropriate.',
      'Remove redundant modifiers and filler while preserving meaning.',
    ],
  },
  reimagine: {
    label: 'Reimagine',
    rules: [
      'Transformation intensity: REIMAGINE (complete stylistic overhaul).',
      'Fully restyle the text to match the selected style/tone/controls.',
      'You may radically change phrasing and structure, but never the meaning or facts.',
    ],
  },
};

function asArray(value) {
  return Array.isArray(value) ? value.filter((v) => typeof v === 'string' && v.trim()) : [];
}

function normalizeControls(controls = {}) {
  const n = Number(controls.targetWordCount);
  return {
    style: typeof controls.style === 'string' ? controls.style : 'conversational',
    tone: typeof controls.tone === 'string' ? controls.tone : 'neutral',
    preserveOriginalTone: Boolean(controls.preserveOriginalTone),
    vocabulary: typeof controls.vocabulary === 'string' ? controls.vocabulary : 'standard',
    sentenceStructure: typeof controls.sentenceStructure === 'string' ? controls.sentenceStructure : 'balanced',
    length: typeof controls.length === 'string' ? controls.length : 'maintain',
    targetWordCount: Number.isFinite(n) && n > 0 ? Math.min(5000, Math.round(n)) : null,
    intensity: typeof controls.intensity === 'string' ? controls.intensity : 'polish',
    customInstructions: typeof controls.customInstructions === 'string' ? controls.customInstructions.slice(0, 500) : '',
  };
}

export function compileTransformPrompt(input = {}) {
  const controls = normalizeControls(input.controls);
  const style = STYLE_RULES[controls.style] || STYLE_RULES.conversational;
  const tone = TONE_RULES[controls.tone] || TONE_RULES.neutral;
  const vocabulary = VOCABULARY_RULES[controls.vocabulary] || VOCABULARY_RULES.standard;
  const structure = STRUCTURE_RULES[controls.sentenceStructure] || STRUCTURE_RULES.balanced;
  const length = LENGTH_RULES[controls.length] || LENGTH_RULES.maintain;
  const intensity = INTENSITY_RULES[controls.intensity] || INTENSITY_RULES.polish;

  const preservation = buildPreservationInstructions(input.text || '');

  const systemLines = [
    'You are WriteCraft, a writing refinement engine.',
    'Your job is to transform the user\'s text according to the control matrix below.',
    '',
    '## Source fidelity (non-negotiable)',
    '- NEVER invent facts, names, quotes, citations, numbers, events, or claims not present in the source.',
    '- NEVER extrapolate unsupported arguments or add new information.',
    '- NEVER alter numerical data, dates, measurements, or named entities.',
    '- Preserve the user\'s meaning and intent.',
    '',
    preservation.text,
    '',
    '## Output contract (strict)',
    '- Return ONLY the refined prose. No preamble, no explanation, no "Here is..." filler.',
    '- Do not wrap the answer in markdown fences unless the source used them.',
    '- Use this exact delimiter format:',
    '<<<REFINED_TEXT>>>',
    '(the refined text only)',
    '<<<END_REFINED_TEXT>>>',
    '',
    '## Style',
    `Selected style: ${style.label}.`,
    ...style.rules.map((r) => `- ${r}`),
    '',
    '## Tone',
    controls.preserveOriginalTone
      ? '- Preserve the original emotional tone/temperature. Do not make it warmer, colder, more excited, or more serious.'
      : `- Apply tone: ${controls.tone}. ${tone}`,
    '',
    '## Controls',
    `- ${vocabulary}`,
    `- ${structure}`,
    `- ${length}`,
    ...intensity.rules.map((r) => `- ${r}`),
  ];

  // Specific reinforcing constraints (examples from spec)
  if (controls.intensity === 'proofread') {
    systemLines.push('- Lexical preservation rule: keep original word choices unless a correction is required.');
  }
  if (controls.intensity === 'rewrite' && controls.tone === 'persuasive' && controls.length === 'concise') {
    systemLines.push('- Emphasis rule: strengthen active verbs and trim redundant modifiers to increase persuasive impact.');
  }
  if (controls.length === 'concise') {
    systemLines.push('- Do not pad output. Remove redundancy first.');
  }
  if (controls.length === 'expanded') {
    systemLines.push('- Expansion must come only from clarifying existing meaning; never fabricate details.');
  }
  if (controls.targetWordCount) {
    systemLines.push(`- Target word count: approximately ${controls.targetWordCount} words (stay within +/-10% when possible while preserving meaning).`);
  }

  const custom = controls.customInstructions.trim();
  if (custom) {
    systemLines.push('', '## Custom instructions (apply only if they do not conflict with source fidelity)', `- ${custom}`);
  }

  systemLines.push('', '## Final check', '- Confirm no new facts were added and no numbers/names were changed.', '- Return only the delimited refined text.');

  return {
    version: 'wc-prompt-v1',
    controls,
    systemPrompt: systemLines.join('\n'),
    userPrompt: [
      'Transform the following source text. Preserve its meaning and facts.',
      '',
      '<<<SOURCE_TEXT>>>',
      String(input.text || ''),
      '<<<END_SOURCE_TEXT>>>',
    ].join('\n'),
    outputSchema: {
      format: 'delimited-text',
      start: '<<<REFINED_TEXT>>>',
      end: '<<<END_REFINED_TEXT>>>',
    },
    preservation: preservation.anchors,
  };
}

export function extractDelimitedText(output) {
  if (typeof output !== 'string') return '';
  const start = '<<<REFINED_TEXT>>>';
  const end = '<<<END_REFINED_TEXT>>>';
  const s = output.indexOf(start);
  const e = output.indexOf(end);
  if (s !== -1 && e !== -1 && e > s) {
    return output.slice(s + start.length, e).trim();
  }
  // Fallback: strip common filler if model ignored contract.
  return output
    .replace(/^here\s+is\s+(your|the)\s+.*?:\s*/i, '')
    .replace(/^rewritten\s+text\s*:?\s*/i, '')
    .trim();
}
