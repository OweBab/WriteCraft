export type Tone = 'neutral' | 'formal' | 'casual' | 'confident' | 'friendly';

export type WritingStyle = 'general' | 'email' | 'academic' | 'message' | 'professional';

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
