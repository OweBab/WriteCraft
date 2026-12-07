export type Tone = 'neutral' | 'formal' | 'casual' | 'confident' | 'friendly';

export type Intent = 'general' | 'email' | 'academic' | 'message' | 'professional';

export type LengthPreference = 'keep' | 'shorten' | 'tighten';

export type Formality = 'auto' | 'more' | 'less';

export interface WritingControls {
  tone: Tone;
  intent: Intent;
  length: LengthPreference;
  formality: Formality;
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
