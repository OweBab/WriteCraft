export type Tone =
  | 'neutral'
  | 'friendly'
  | 'professional'
  | 'confident'
  | 'enthusiastic'
  | 'diplomatic'
  | 'persuasive'
  | 'empathetic'
  | 'humorous'
  | 'serious'
  | 'direct';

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

export type LengthPreference = 'concise' | 'maintain' | 'expanded';

export type Vocabulary = 'elementary' | 'standard' | 'advanced';

export type SentenceStructure = 'short' | 'balanced' | 'complex';

export type Intensity = 'proofread' | 'polish' | 'rewrite' | 'reimagine';

export interface WritingControls {
  style: WritingStyle;
  tone: Tone;
  preserveOriginalTone: boolean;
  vocabulary: Vocabulary;
  sentenceStructure: SentenceStructure;
  length: LengthPreference;
  targetWordCount: number | null;
  intensity: Intensity;
  removeFillers: boolean;
  fixSpacing: boolean;
  adjustContractions: boolean;
  flagPassiveVoice: boolean;
  customInstructions: string;
}

export interface TransformRequest {
  text: string;
  controls: WritingControls;
}

export interface ValidationResult {
  warnings: string[];
  semanticDrift?: {
    flagged: boolean;
    sourceSentences: number;
    outputSentences: number;
    sourceWords: number;
    outputWords: number;
    ratio: number;
  };
}

export interface TransformResult {
  original: string;
  refined: string;
  notes: string[];
  createdAt: string;
  validation?: ValidationResult;
}

export interface TextVersion {
  id: string;
  label: string;
  refined: string;
  note?: string;
  validation?: ValidationResult;
}

export interface WritingProfile {
  id: string;
  name: string;
  controls: WritingControls;
  builtIn?: boolean;
  color?: string;
  updatedAt: string;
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

export interface ToneRule {
  value: Tone;
  label: string;
  descriptor: string;
  example: string;
  guidance: string;
}
