import { STYLE_OPTIONS } from '../../features/writing/constants.ts';
import type { StyleRule, WritingControls } from '../../features/writing/types.ts';

export interface TransformPlan {
  style: StyleRule;
  tone: WritingControls['tone'];
  goals: string[];
  constraints: string[];
}

export function getStyleRule(style: WritingControls['style']): StyleRule {
  return (STYLE_OPTIONS.find((option) => option.id === style) ?? STYLE_OPTIONS[0])!;
}

/**
 * Builds a deterministic transform plan (prompt-builder architecture).
 * This encodes style/tone intent as explicit rules. A future LLM provider can
 * turn this same plan into a model prompt without changing UI/state contracts.
 */
export function buildTransformPlan(controls: WritingControls): TransformPlan {
  const style = getStyleRule(controls.style);
  const goals: string[] = [
    `Apply ${style.label} style: ${style.description}`,
    ...style.guidance,
  ];

  if (controls.tone !== 'neutral') goals.push(`Tone of voice: ${controls.tone}.`);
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

  return { style, tone: controls.tone, goals, constraints };
}
