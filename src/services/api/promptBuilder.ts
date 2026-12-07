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

  if (controls.length === 'shorten') goals.push('Make the result more compact.');
  if (controls.length === 'tighten') goals.push('Trim small redundancies.');
  if (controls.sentenceStructure === 'shorter') goals.push('Prefer shorter sentences.');
  if (controls.sentenceStructure === 'varied') goals.push('Vary sentence rhythm where natural.');
  if (controls.vocabulary === 'simple') goals.push('Prefer plain words.');
  if (controls.vocabulary === 'advanced') goals.push('Allow more precise wording.');

  const constraints = [
    'Do not add new facts, claims, names, numbers, or events.',
    'Preserve the user’s meaning and intent.',
    'Return only refined writing, not commentary.',
  ];

  if (controls.preserveOriginalTone) {
    constraints.push('Do not shift emotional temperature or voice.');
  }

  return { style, tone, preserveOriginalTone: controls.preserveOriginalTone, goals, constraints, compatibilityHint };
}
