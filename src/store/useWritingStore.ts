import { create } from 'zustand';
import { DEFAULT_CONTROLS, INTENSITY_OPTIONS, LENGTH_OPTIONS, STRUCTURE_OPTIONS, STYLE_OPTIONS, TONE_OPTIONS, VOCABULARY_OPTIONS } from '../features/writing/constants.ts';
import type { HistoryEntry, TextVersion, TransformRequest, ValidationResult, WritingControls } from '../features/writing/types.ts';
import { generateVariations, transformText } from '../services/api/transformService.ts';

const CONTROLS_STORAGE_KEY = 'writecraft_controls_v1';
const RECENT_INSTRUCTIONS_KEY = 'writecraft_recent_instructions_v1';

function isOneOf<T extends string>(value: unknown, options: readonly { value?: T; id?: T }[]): value is T {
  return typeof value === 'string' && options.some((o) => (o.value ?? o.id) === value);
}

function loadControls(): WritingControls {
  try {
    const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTROLS;
    const parsed = JSON.parse(raw) as Partial<WritingControls>;
    const merged = { ...DEFAULT_CONTROLS, ...parsed };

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
    if (typeof merged.customInstructions !== 'string') merged.customInstructions = DEFAULT_CONTROLS.customInstructions;
    merged.customInstructions = merged.customInstructions.slice(0, 500);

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

function loadRecentInstructions(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_INSTRUCTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()).slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecentInstructions(items: string[]) {
  try { localStorage.setItem(RECENT_INSTRUCTIONS_KEY, JSON.stringify(items.slice(0, 6))); } catch {}
}

interface WritingState {
  originalText: string;
  refinedText: string;
  controls: WritingControls;
  isTransforming: boolean;
  isGeneratingVariations: boolean;
  error: string | null;
  notes: string[];
  history: HistoryEntry[];
  versions: TextVersion[];
  activeVersionId: string | null;
  validation: ValidationResult | null;
  recentInstructions: string[];

  setOriginalText: (value: string) => void;
  setRefinedText: (value: string) => void;
  updateControl: <K extends keyof WritingControls>(key: K, value: WritingControls[K]) => void;
  resetControls: () => void;
  runTransform: () => Promise<void>;
  runVariations: () => Promise<void>;
  setActiveVersion: (id: string) => void;
  rememberInstruction: (value: string) => void;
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
  isGeneratingVariations: false,
  error: null,
  notes: [],
  history: [],
  versions: [],
  activeVersionId: null,
  validation: null,
  recentInstructions: loadRecentInstructions(),

  setOriginalText: (value) => set({ originalText: value }),
  setRefinedText: (value) => {
    const { activeVersionId, versions } = get();
    if (activeVersionId) {
      set({
        refinedText: value,
        versions: versions.map((v) => (v.id === activeVersionId ? { ...v, refined: value } : v)),
      });
    } else {
      set({ refinedText: value });
    }
  },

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

  rememberInstruction: (value: string) => {
    const clean = value.trim().slice(0, 500);
    if (!clean) return;
    set((state) => {
      const next = [clean, ...state.recentInstructions.filter((x) => x !== clean)].slice(0, 6);
      saveRecentInstructions(next);
      return { recentInstructions: next };
    });
  },

  runTransform: async () => {
    const { originalText, controls, rememberInstruction } = get();
    if (!originalText.trim()) {
      set({ error: 'Add some text in the original panel first.', notes: [] });
      return;
    }

    if (controls.customInstructions.trim()) rememberInstruction(controls.customInstructions);
    set({ isTransforming: true, error: null, notes: [], validation: null, versions: [], activeVersionId: null, refinedText: '' });

    const request: TransformRequest = { text: originalText, controls };

    try {
      const result = await transformText(request, {
        onDelta: (full) => set({ refinedText: full }),
      });
      const entry: HistoryEntry = {
        id: makeId(),
        original: result.original,
        refined: result.refined,
        controls,
        createdAt: result.createdAt,
      };

      const version: TextVersion = {
        id: 'v1',
        label: 'Version 1',
        refined: result.refined,
        note: 'Primary version',
        ...(result.validation ? { validation: result.validation } : {}),
      };
      set((state) => ({
        refinedText: result.refined,
        notes: result.notes,
        validation: result.validation ?? null,
        versions: [version],
        activeVersionId: 'v1',
        history: [entry, ...state.history].slice(0, 20),
        isTransforming: false,
      }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Something went wrong while refining the text.';
      set({ isTransforming: false, error: msg });
    }
  },

  runVariations: async () => {
    const { originalText, controls, rememberInstruction } = get();
    if (!originalText.trim()) {
      set({ error: 'Add some text in the original panel first.', notes: [] });
      return;
    }
    if (controls.customInstructions.trim()) rememberInstruction(controls.customInstructions);
    set({ isGeneratingVariations: true, error: null, validation: null });
    try {
      const result = await generateVariations({ text: originalText, controls }, 3);
      const versions: TextVersion[] = result.versions.map((v, i) => ({
        id: v.id || `v${i + 1}`,
        label: `Version ${i + 1}`,
        refined: v.refined,
        ...(v.note ? { note: v.note } : {}),
        ...(v.validation ? { validation: v.validation } : {}),
      }));
      const active = versions[0];
      set({
        versions,
        activeVersionId: active?.id ?? null,
        refinedText: active?.refined ?? '',
        notes: result.notes,
        validation: active?.validation ?? null,
        isGeneratingVariations: false,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not generate variations.';
      set({ isGeneratingVariations: false, error: msg });
    }
  },

  setActiveVersion: (id) => {
    const v = get().versions.find((x) => x.id === id);
    if (!v) return;
    set({ activeVersionId: id, refinedText: v.refined, validation: v.validation ?? null });
  },

  useRefinedAsOriginal: () => {
    const { refinedText } = get();
    if (!refinedText.trim()) return;
    set({ originalText: refinedText });
  },

  clearAll: () => set({ originalText: '', refinedText: '', notes: [], error: null, versions: [], activeVersionId: null, validation: null }),
}));
