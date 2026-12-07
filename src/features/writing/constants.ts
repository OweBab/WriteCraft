import type { WritingControls } from './types.ts';

export const DEFAULT_CONTROLS: WritingControls = {
  tone: 'neutral',
  intent: 'general',
  length: 'keep',
  formality: 'auto',
  removeFillers: true,
  fixSpacing: true,
  adjustContractions: false,
  flagPassiveVoice: true,
};

export const TONE_OPTIONS = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'formal', label: 'Formal' },
  { value: 'casual', label: 'Casual' },
  { value: 'confident', label: 'Confident' },
  { value: 'friendly', label: 'Friendly' },
] as const;

export const INTENT_OPTIONS = [
  { value: 'general', label: 'General rewrite' },
  { value: 'email', label: 'Email' },
  { value: 'academic', label: 'Academic' },
  { value: 'message', label: 'Message' },
  { value: 'professional', label: 'Professional' },
] as const;

export const LENGTH_OPTIONS = [
  { value: 'keep', label: 'Keep similar' },
  { value: 'shorten', label: 'Shorten' },
  { value: 'tighten', label: 'Tighten slightly' },
] as const;

export const FORMALITY_OPTIONS = [
  { value: 'auto', label: 'Auto (match tone)' },
  { value: 'more', label: 'More formal' },
  { value: 'less', label: 'Less formal' },
] as const;
