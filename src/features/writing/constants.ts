import type { StyleRule, ToneRule, WritingControls, WritingStyle } from './types.ts';

export const DEFAULT_CONTROLS: WritingControls = {
  style: 'conversational',
  tone: 'neutral',
  preserveOriginalTone: false,
  vocabulary: 'standard',
  sentenceStructure: 'balanced',
  length: 'maintain',
  targetWordCount: null,
  intensity: 'polish',
  removeFillers: true,
  fixSpacing: true,
  adjustContractions: false,
  flagPassiveVoice: true,
  customInstructions: '',
};

export const CUSTOM_INSTRUCTION_CHIPS = [
  'Replace passive verbs with active ones',
  'Avoid corporate buzzwords',
  'Tailor this for a non-technical executive',
  'Keep all medical terminology intact',
  'Make the opening sentence stronger',
  'Use shorter paragraphs',
] as const;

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

export const TONE_OPTIONS: readonly ToneRule[] = [
  { value: 'neutral', label: 'Neutral', descriptor: 'Balanced and even', example: 'Clear, no emotional lean.', guidance: 'Keep wording steady and plain.' },
  { value: 'friendly', label: 'Friendly', descriptor: 'Warm and approachable', example: 'Feels welcoming and human.', guidance: 'Use warm, approachable phrasing.' },
  { value: 'professional', label: 'Professional', descriptor: 'Polished and respectful', example: 'Suitable for work contexts.', guidance: 'Keep language polished and respectful.' },
  { value: 'confident', label: 'Confident', descriptor: 'Direct and assured', example: 'Sounds decisive and clear.', guidance: 'Remove hesitation and be direct.' },
  { value: 'enthusiastic', label: 'Enthusiastic', descriptor: 'Positive and energetic', example: 'Shows energy and momentum.', guidance: 'Add positive energy without exaggeration.' },
  { value: 'diplomatic', label: 'Diplomatic', descriptor: 'Careful and tactful', example: 'Softens sensitive points.', guidance: 'Be tactful and balanced on sensitive points.' },
  { value: 'persuasive', label: 'Persuasive', descriptor: 'Convincing and motivating', example: 'Encourages action.', guidance: 'Frame points to encourage action.' },
  { value: 'empathetic', label: 'Empathetic', descriptor: 'Understanding and supportive', example: 'Acknowledges feelings.', guidance: 'Acknowledge the reader’s perspective.' },
  { value: 'humorous', label: 'Humorous', descriptor: 'Light and playful', example: 'Adds a gentle wink.', guidance: 'Add lightness without undermining meaning.' },
  { value: 'serious', label: 'Serious', descriptor: 'Sober and focused', example: 'Signals importance.', guidance: 'Keep the message focused and weighty.' },
  { value: 'direct', label: 'Direct', descriptor: 'Plain and to the point', example: 'No extra cushioning.', guidance: 'Get to the point quickly.' },
] as const;

const FORMAL_STYLES: WritingStyle[] = ['academic', 'technical', 'journalistic', 'business'];

export function getToneStyleHint(style: WritingStyle, tone: WritingControls['tone'], preserveOriginalTone: boolean): string {
  if (preserveOriginalTone) {
    return 'Original tone is locked: structural cleanup will apply, but emotional temperature will be preserved.';
  }

  if (tone === 'neutral') return 'Neutral tone keeps the style’s natural voice without added emotional color.';

  const styleIsFormal = FORMAL_STYLES.includes(style);
  const playfulTone = tone === 'humorous' || tone === 'enthusiastic';
  const warmTone = tone === 'friendly' || tone === 'empathetic';

  if (style === 'technical' && playfulTone) {
    return 'Technical + playful tone: clarity and accuracy stay primary; lightness is applied only where it won’t blur meaning.';
  }
  if (style === 'academic' && playfulTone) {
    return 'Academic + playful tone: structure stays formal; any lightness will be subtle to preserve credibility.';
  }
  if (style === 'journalistic' && (tone === 'humorous' || tone === 'enthusiastic' || tone === 'persuasive')) {
    return 'Journalistic style keeps facts front and center; this tone will be applied carefully to avoid bias or exaggeration.';
  }
  if (styleIsFormal && warmTone) {
    return 'A warmer tone will soften phrasing while keeping the style’s structure and professionalism intact.';
  }
  if ((style === 'casual' || style === 'conversational') && (tone === 'serious' || tone === 'professional' || tone === 'diplomatic')) {
    return 'This pairing keeps the easy structure but tightens the voice for a more measured feel.';
  }
  if (style === 'creative' && tone === 'serious') {
    return 'Creative structure with a serious tone: expressive phrasing is restrained to match the weight of the message.';
  }
  return `Style and tone are combined independently: ${style} structure with a ${tone} voice.`;
}

export const VOCABULARY_OPTIONS = [
  { value: 'elementary', label: 'Elementary', description: 'Accessible, plain words.', example: 'Short, familiar words.', tooltip: 'Elementary/Accessible: simplest word choices for broad readability.' },
  { value: 'standard', label: 'Standard', description: 'Clear, everyday language.', example: 'Balanced word choice.', tooltip: 'Standard: natural, clear vocabulary for most writing.' },
  { value: 'advanced', label: 'Advanced', description: 'Sophisticated, precise language.', example: 'More precise wording.', tooltip: 'Advanced/Sophisticated: richer lexical precision and nuance.' },
] as const;

export const STRUCTURE_OPTIONS = [
  { value: 'short', label: 'Short', description: 'Punchy, direct sentences.', example: 'Quick, clear statements.', tooltip: 'Short: punchy statements with minimal clauses.' },
  { value: 'balanced', label: 'Balanced', description: 'A natural mix of lengths.', example: 'Variety without complexity.', tooltip: 'Balanced: mix of short and medium sentences for readability.' },
  { value: 'complex', label: 'Complex', description: 'Multi-clause, layered sentences.', example: 'More developed structure.', tooltip: 'Complex: multi-clause constructions with more nuance (when safe).' },
] as const;

export const LENGTH_OPTIONS = [
  { value: 'concise', label: 'Shorter', description: 'About 20–35% shorter.', example: 'Trim to the essentials.', tooltip: 'Shorter: reduce length by roughly 20–35% while preserving core facts.' },
  { value: 'maintain', label: 'Same length', description: 'Keep similar length.', example: 'No major size change.', tooltip: 'Same length: preserve the original scope and word count.' },
  { value: 'expanded', label: 'Longer', description: 'About 20–35% longer.', example: 'Add room for clarity.', tooltip: 'Longer: expand by roughly 20–35% without adding invented facts.' },
] as const;

export const INTENSITY_OPTIONS = [
  { value: 'proofread', label: 'Proofread', description: 'Grammar, spelling, punctuation only.', example: 'Fix errors; keep wording.', tooltip: 'Proofread: strict grammar/spelling/punctuation fixes only.' },
  { value: 'polish', label: 'Polish', description: 'Light phrasing improvements.', example: 'Smoother, still yours.', tooltip: 'Polish: light phrasing improvements while keeping original wording intact.' },
  { value: 'rewrite', label: 'Rewrite', description: 'Restructure for flow and impact.', example: 'Stronger delivery.', tooltip: 'Rewrite: substantial restructuring for flow and impact.' },
  { value: 'reimagine', label: 'Reimagine', description: 'Full stylistic overhaul.', example: 'New expression, same meaning.', tooltip: 'Reimagine: complete stylistic overhaul within the bounds of original meaning.' },
] as const;

export const BUILT_IN_PROFILES = [
  { id: 'builtin-academic-essay', name: 'Academic Essay', color: '#2563eb', controls: { ...DEFAULT_CONTROLS, style: 'academic', tone: 'neutral', vocabulary: 'advanced', sentenceStructure: 'balanced', length: 'maintain', intensity: 'polish' } },
  { id: 'builtin-executive-summary', name: 'Executive Summary', color: '#0f766e', controls: { ...DEFAULT_CONTROLS, style: 'business', tone: 'confident', vocabulary: 'standard', sentenceStructure: 'short', length: 'concise', intensity: 'rewrite' } },
  { id: 'builtin-casual-email', name: 'Casual Email', color: '#ea580c', controls: { ...DEFAULT_CONTROLS, style: 'casual', tone: 'friendly', vocabulary: 'standard', sentenceStructure: 'balanced', length: 'maintain', intensity: 'polish' } },
] as const;
