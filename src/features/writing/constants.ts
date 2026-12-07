import type { WritingControls } from './types.ts';

export const DEFAULT_CONTROLS: WritingControls = {
  style: 'general',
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

export const STYLE_OPTIONS = [
  { value: 'general', label: 'General', description: 'Clear everyday writing.', example: 'Keeps your message direct and natural.' },
  { value: 'email', label: 'Email', description: 'Polished and practical.', example: 'Good for requests, updates, and replies.' },
  { value: 'academic', label: 'Academic', description: 'More formal and structured.', example: 'Suited for essays and explanations.' },
  { value: 'message', label: 'Message', description: 'Short and conversational.', example: 'Useful for chats and quick notes.' },
  { value: 'professional', label: 'Professional', description: 'Clear workplace tone.', example: 'Good for reports and team communication.' },
] as const;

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
