import type { StyleRule, WritingControls } from './types.ts';

export const DEFAULT_CONTROLS: WritingControls = {
  style: 'conversational',
  tone: 'neutral',
  vocabulary: 'balanced',
  sentenceStructure: 'keep',
  length: 'keep',
  intensity: 'balanced',
  removeFillers: true,
  fixSpacing: true,
  adjustContractions: false,
  flagPassiveVoice: true,
};

export const STYLE_SAMPLE_SOURCE =
  'I wanted to reach out because I think we should maybe make some changes to the plan pretty soon.';

export const STYLE_OPTIONS: readonly StyleRule[] = [
  {
    id: 'academic',
    label: 'Academic',
    category: 'Professional',
    description: 'Formal, objective, and structured for essays or research.',
    guidance: [
      'Use formal register and objective phrasing.',
      'Prefer clear transitions and precise claims.',
      'Avoid contractions and casual language.',
    ],
    preview: 'I am writing to recommend that we revise the plan soon, as several adjustments appear necessary.',
    contractionPolicy: 'expand',
    vocabularyBias: 'elevated',
    sentenceBias: 'balanced',
  },
  {
    id: 'business',
    label: 'Business',
    category: 'Professional',
    description: 'Clear, professional, and action-oriented for workplace writing.',
    guidance: [
      'Prioritize clarity and action-oriented phrasing.',
      'Keep a professional workplace tone.',
      'Make next steps easy to understand.',
    ],
    preview: 'I’m reaching out to recommend we update the plan soon to keep the work on track.',
    contractionPolicy: 'preserve',
    vocabularyBias: 'balanced',
    sentenceBias: 'tight',
  },
  {
    id: 'technical',
    label: 'Technical',
    category: 'Professional',
    description: 'Precise and unambiguous for instructions or technical context.',
    guidance: [
      'Use precise, unambiguous wording.',
      'Favor logical structure over stylistic flourish.',
      'Keep terms consistent and direct.',
    ],
    preview: 'I am contacting you to recommend revising the plan soon; specific changes are needed.',
    contractionPolicy: 'expand',
    vocabularyBias: 'precise',
    sentenceBias: 'tight',
  },
  {
    id: 'journalistic',
    label: 'Journalistic',
    category: 'Professional',
    description: 'Factual, active, and concise with front-loaded clarity.',
    guidance: [
      'Lead with the key point.',
      'Prefer active voice and factual clarity.',
      'Keep sentences concise and concrete.',
    ],
    preview: 'I recommend updating the plan soon because several changes are needed.',
    contractionPolicy: 'preserve',
    vocabularyBias: 'plain',
    sentenceBias: 'tight',
  },
  {
    id: 'casual',
    label: 'Casual',
    category: 'Everyday',
    description: 'Relaxed and natural for everyday notes.',
    guidance: [
      'Relax syntactic rigidity.',
      'Keep wording natural and easy.',
      'Allow a friendly, everyday feel.',
    ],
    preview: 'I wanted to reach out because I think we should tweak the plan soon.',
    contractionPolicy: 'allow',
    vocabularyBias: 'plain',
    sentenceBias: 'flowing',
  },
  {
    id: 'simple',
    label: 'Simple',
    category: 'Everyday',
    description: 'Plain-language clarity with minimal jargon.',
    guidance: [
      'Use plain words and short sentences.',
      'Remove jargon and unnecessary complexity.',
      'Make the meaning easy to grasp quickly.',
    ],
    preview: 'I think we should change the plan soon.',
    contractionPolicy: 'allow',
    vocabularyBias: 'plain',
    sentenceBias: 'tight',
  },
  {
    id: 'conversational',
    label: 'Conversational',
    category: 'Everyday',
    description: 'Natural spoken rhythm while staying clear.',
    guidance: [
      'Mirror natural spoken rhythm.',
      'Keep the message clear and coherent.',
      'Sound like a real person talking.',
    ],
    preview: 'I wanted to reach out because I think we should make a few changes to the plan soon.',
    contractionPolicy: 'allow',
    vocabularyBias: 'balanced',
    sentenceBias: 'flowing',
  },
  {
    id: 'creative',
    label: 'Creative',
    category: 'Expressive',
    description: 'Expressive wording with more color and cadence.',
    guidance: [
      'Allow richer imagery and expressive word choices.',
      'Vary cadence for a more vivid feel.',
      'Keep meaning intact while adding texture.',
    ],
    preview: 'I’m reaching out with a nudge: the plan could use a few timely changes to find its best shape.',
    contractionPolicy: 'allow',
    vocabularyBias: 'expressive',
    sentenceBias: 'varied',
  },
] as const;

export const STYLE_CATEGORIES = ['Professional', 'Everyday', 'Expressive'] as const;

export const TONE_OPTIONS = [
  { value: 'neutral', label: 'Neutral', description: 'Balanced and plain.', example: 'No strong emotional color.' },
  { value: 'formal', label: 'Formal', description: 'More respectful and polished.', example: '“I would appreciate your response.”' },
  { value: 'casual', label: 'Casual', description: 'Relaxed and natural.', example: '“Can you get back to me?”' },
  { value: 'confident', label: 'Confident', description: 'More direct and assured.', example: 'Removes hesitant phrasing.' },
  { value: 'friendly', label: 'Friendly', description: 'Warm and approachable.', example: 'Softer wording.' },
] as const;

export const VOCABULARY_OPTIONS = [
  { value: 'simple', label: 'Simple', description: 'Use plainer words.', example: '“use” instead of “utilize”.' },
  { value: 'balanced', label: 'Balanced', description: 'Keep natural variety.', example: 'A mix of simple and precise words.' },
  { value: 'advanced', label: 'Advanced', description: 'Allow more precise wording.', example: 'More formal vocabulary choices.' },
] as const;

export const STRUCTURE_OPTIONS = [
  { value: 'keep', label: 'Keep', description: 'Preserve sentence shape.', example: 'Minimal structural changes.' },
  { value: 'shorter', label: 'Shorter', description: 'Prefer tighter sentences.', example: 'Cuts extra filler.' },
  { value: 'varied', label: 'Varied', description: 'Mix sentence rhythm.', example: 'A bit more flow.' },
] as const;

export const LENGTH_OPTIONS = [
  { value: 'keep', label: 'Keep', description: 'Similar length.', example: 'No major shortening.' },
  { value: 'shorten', label: 'Shorten', description: 'More compact.', example: 'Removes unnecessary words.' },
  { value: 'tighten', label: 'Tighten', description: 'Slightly leaner.', example: 'Small trims only.' },
] as const;

export const INTENSITY_OPTIONS = [
  { value: 'light', label: 'Light', description: 'Small touch-ups.', example: 'Minimal edits.' },
  { value: 'balanced', label: 'Balanced', description: 'Noticeable refinement.', example: 'Default editing pass.' },
  { value: 'strong', label: 'Strong', description: 'More decisive edits.', example: 'Applies more cleanup rules.' },
] as const;
