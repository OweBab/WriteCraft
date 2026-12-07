import { STYLE_OPTIONS, TONE_OPTIONS, getToneStyleHint } from '../../features/writing/constants.ts';
import type { StyleRule, ToneRule, WritingControls } from '../../features/writing/types.ts';

export interface TransformPlan {
  style: StyleRule;
  tone: ToneRule;
  preserveOriginalTone: boolean;
  goals: string[];
  constraints: string[];
  compatibilityHint: string;
}

export function getStyleRule(style: WritingControls['style']): StyleRule {
  return (STYLE_OPTIONS.find((option) => option.id === style) ?? STYLE_OPTIONS[0])!;
}

export function getToneRule(tone: WritingControls['tone']): ToneRule {
  return (TONE_OPTIONS.find((option) => option.value === tone) ?? TONE_OPTIONS[0])!;
}

/**
 * Builds a deterministic transform plan (prompt-builder architecture).
 * Style and tone are treated as orthogonal dimensions.
 * This encodes intent as explicit rules. A future LLM provider can turn this
 * same plan into a model prompt without changing UI/state contracts.
 */
export function buildTransformPlan(controls: WritingControls): TransformPlan {
  const style = getStyleRule(controls.style);
  const tone = getToneRule(controls.tone);
  const compatibilityHint = getToneStyleHint(controls.style, controls.tone, controls.preserveOriginalTone);

  const goals: string[] = [
    `Apply ${style.label} style: ${style.description}`,
    ...style.guidance,
  ];

  if (controls.preserveOriginalTone) {
    goals.push('Preserve the original emotional tone/temperature; apply structural and stylistic cleanup only.');
  } else {
    goals.push(`Apply ${tone.label} tone: ${tone.guidance}`);
  }

  // Intensity
  const intensityGoals: Record<WritingControls['intensity'], string> = {
    proofread: 'Proofread only: fix grammar, spelling, and punctuation without changing phrasing.',
    polish: 'Polish lightly: improve phrasing while keeping original wording mostly intact.',
    rewrite: 'Rewrite substantially for flow and impact while preserving meaning.',
    reimagine: 'Reimagine completely in style/voice while preserving the original meaning and facts.',
  };
  goals.push(intensityGoals[controls.intensity]);

  // Length
  if (controls.length === 'concise') goals.push('Length target: concise (about 25% shorter) without removing core facts.');
  if (controls.length === 'maintain') goals.push('Length target: maintain similar length.');
  if (controls.length === 'expanded') goals.push('Length target: expanded (about 25% longer) without adding new facts.');

  // Sentence structure
  if (controls.sentenceStructure === 'short') goals.push('Prefer short, punchy sentences.');
  if (controls.sentenceStructure === 'balanced') goals.push('Use balanced sentence variety.');
  if (controls.sentenceStructure === 'complex') goals.push('Allow complex, multi-clause constructions when clear.');

  // Vocabulary
  if (controls.vocabulary === 'elementary') goals.push('Use elementary/accessible vocabulary.');
  if (controls.vocabulary === 'standard') goals.push('Use standard, clear vocabulary.');
  if (controls.vocabulary === 'advanced') goals.push('Use advanced/sophisticated vocabulary with precision.');

  const constraints = [
    'Do not add new facts, claims, names, numbers, or events.',
    'Preserve the user’s meaning and intent.',
    'Return only refined writing, not commentary.',
  ];

  if (controls.preserveOriginalTone) {
    constraints.push('Do not shift emotional temperature or voice.');
  }
  if (controls.intensity === 'proofread') {
    constraints.push('Do not rephrase or restructure beyond necessary corrections.');
  }

  return { style, tone, preserveOriginalTone: controls.preserveOriginalTone, goals, constraints, compatibilityHint };
}
