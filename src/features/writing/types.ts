export type Tone = 'neutral' | 'formal' | 'casual' | 'confident' | 'friendly';

export type WritingStyle =
  | 'academic'
  | 'business'
  | 'casual'
  | 'simple'
  | 'creative'
  | 'journalistic'
  | 'technical'
  | 'conversational';

export type StyleCategory = 'Professional' | 'Everyday' | 'Expressive';

export type LengthPreference = 'keep' | 'shorten' | 'tighten';

export type Vocabulary = 'simple' | 'balanced' | 'advanced';

export type SentenceStructure = 'keep' | 'shorter' | 'varied';

export type Intensity = 'light' | 'balanced' | 'strong';

export interface WritingControls {
  style: WritingStyle;
  tone: Tone;
  vocabulary: Vocabulary;
  sentenceStructure: SentenceStructure;
  length: LengthPreference;
  intensity: Intensity;
  removeFillers: boolean;
  fixSpacing: boolean;
  adjustContractions: boolean;
  flagPassiveVoice: boolean;
}

export interface TransformRequest {
  text: string;
  controls: WritingControls;
}

export interface TransformResult {
  original: string;
  refined: string;
  notes: string[];
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  original: string;
  refined: string;
  controls: WritingControls;
  createdAt: string;
}

export interface StyleRule {
  id: WritingStyle;
  label: string;
  category: StyleCategory;
  description: string;
  guidance: string[];
  preview: string;
  contractionPolicy: 'expand' | 'allow' | 'preserve';
  vocabularyBias: 'plain' | 'balanced' | 'elevated' | 'precise' | 'expressive';
  sentenceBias: 'tight' | 'balanced' | 'varied' | 'flowing';
}
