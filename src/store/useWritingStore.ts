import { create } from 'zustand';
import { DEFAULT_CONTROLS, INTENSITY_OPTIONS, LENGTH_OPTIONS, STRUCTURE_OPTIONS, STYLE_OPTIONS, TONE_OPTIONS, VOCABULARY_OPTIONS } from '../features/writing/constants.ts';
import type { HistoryEntry, TransformRequest, WritingControls } from '../features/writing/types.ts';
import { transformText } from '../services/api/transformService.ts';

const CONTROLS_STORAGE_KEY = 'writecraft_controls_v1';

function isOneOf<T extends string>(value: unknown, options: readonly { value?: T; id?: T }[]): value is T {
  return typeof value === 'string' && options.some((o) => (o.value ?? o.id) === value);
}

function loadControls(): WritingControls {
  try {
    const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTROLS;
    const parsed = JSON.parse(raw) as Partial<WritingControls>;
    const merged = { ...DEFAULT_CONTROLS, ...parsed };

    // Validate enums so old persisted values don't break the new control model.
    if (!isOneOf(merged.style, STYLE_OPTIONS)) merged.style = DEFAULT_CONTROLS.style;
    if (!isOneOf(merged.tone, TONE_OPTIONS)) merged.tone = DEFAULT_CONTROLS.tone;
    if (!isOneOf(merged.vocabulary, VOCABULARY_OPTIONS)) merged.vocabulary = DEFAULT_CONTROLS.vocabulary;
    if (!isOneOf(merged.sentenceStructure, STRUCTURE_OPTIONS)) merged.sentenceStructure = DEFAULT_CONTROLS.sentenceStructure;
    if (!isOneOf(merged.length, LENGTH_OPTIONS)) merged.length = DEFAULT_CONTROLS.length;
    if (!isOneOf(merged.intensity, INTENSITY_OPTIONS)) merged.intensity = DEFAULT_CONTROLS.intensity;
    if (typeof merged.preserveOriginalTone !== 'boolean') merged.preserveOriginalTone = DEFAULT_CONTROLS.preserveOriginalTone;
    if (typeof merged.removeFillers !== 'boolean') merged.removeFillers = DEFAULT_CONTROLS.removeFillers;
    if (typeof merged.fixSpacing !== 'boolean') merged.fixSpacing = DEFAULT_CONTROLS.fixSpacing;
    if (typeof merged.adjustContractions !== 'boolean') merged.adjustContractions = DEFAULT_CONTROLS.adjustContractions;
    if (typeof merged.flagPassiveVoice !== 'boolean') merged.flagPassiveVoice = DEFAULT_CONTROLS.flagPassiveVoice;

    return merged;
  } catch {
    return DEFAULT_CONTROLS;
  }
}

function saveControls(controls: WritingControls) {
  try {
    localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(controls));
  } catch {
    // ignore
  }
}

interface WritingState {
  originalText: string;
  refinedText: string;
  controls: WritingControls;
  isTransforming: boolean;
  error: string | null;
  notes: string[];
  history: HistoryEntry[];

  setOriginalText: (value: string) => void;
  setRefinedText: (value: string) => void;
  updateControl: <K extends keyof WritingControls>(key: K, value: WritingControls[K]) => void;
  resetControls: () => void;
  runTransform: () => Promise<void>;
  useRefinedAsOriginal: () => void;
  clearAll: () => void;
}

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const useWritingStore = create<WritingState>((set, get) => ({
  originalText: '',
  refinedText: '',
  controls: loadControls(),
  isTransforming: false,
  error: null,
  notes: [],
  history: [],

  setOriginalText: (value) => set({ originalText: value }),
  setRefinedText: (value) => set({ refinedText: value }),

  updateControl: (key, value) =>
    set((state) => {
      const controls = { ...state.controls, [key]: value };
      saveControls(controls);
      return { controls };
    }),

  resetControls: () => {
    saveControls(DEFAULT_CONTROLS);
    set({ controls: DEFAULT_CONTROLS });
  },

  runTransform: async () => {
    const { originalText, controls } = get();
    if (!originalText.trim()) {
      set({ error: 'Add some text in the original panel first.', notes: [] });
      return;
    }

    set({ isTransforming: true, error: null });

    const request: TransformRequest = { text: originalText, controls };

    try {
      const result = await transformText(request);
      const entry: HistoryEntry = {
        id: makeId(),
        original: result.original,
        refined: result.refined,
        controls,
        createdAt: result.createdAt,
      };

      set((state) => ({
        refinedText: result.refined,
        notes: result.notes,
        history: [entry, ...state.history].slice(0, 20),
        isTransforming: false,
      }));
    } catch {
      set({ isTransforming: false, error: 'Something went wrong while refining the text.' });
    }
  },

  useRefinedAsOriginal: () => {
    const { refinedText } = get();
    if (!refinedText.trim()) return;
    set({ originalText: refinedText });
  },

  clearAll: () => set({ originalText: '', refinedText: '', notes: [], error: null }),
}));
