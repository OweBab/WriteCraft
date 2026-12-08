import { create } from 'zustand';
import { BUILT_IN_PROFILES, DEFAULT_CONTROLS, INTENSITY_OPTIONS, LENGTH_OPTIONS, STRUCTURE_OPTIONS, STYLE_OPTIONS, TONE_OPTIONS, VOCABULARY_OPTIONS } from '../features/writing/constants.ts';
import type { HistoryEntry, TextVersion, TransformRequest, ValidationResult, WritingControls, WritingProfile } from '../features/writing/types.ts';
import { generateVariations, transformText } from '../services/api/transformService.ts';

const CONTROLS_STORAGE_KEY = 'writecraft_controls_v1';
const RECENT_INSTRUCTIONS_KEY = 'writecraft_recent_instructions_v1';
const PROFILES_KEY = 'writecraft_profiles_v1';
const ACTIVE_PROFILE_KEY = 'writecraft_active_profile_v1';
const DRAFTS_KEY = 'writecraft_drafts_v1';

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
    if (merged.targetWordCount !== null && merged.targetWordCount !== undefined) {
      const n = Number(merged.targetWordCount);
      merged.targetWordCount = Number.isFinite(n) && n > 0 ? Math.min(5000, Math.round(n)) : null;
    } else {
      merged.targetWordCount = null;
    }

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

function loadProfiles(): WritingProfile[] {
  const builtIns: WritingProfile[] = BUILT_IN_PROFILES.map((p) => ({ ...p, builtIn: true, updatedAt: new Date().toISOString() }));
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return builtIns;
    const parsed = JSON.parse(raw);
    const custom = Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.controls) : [];
    return [...builtIns, ...custom];
  } catch {
    return builtIns;
  }
}

function saveCustomProfiles(profiles: WritingProfile[]) {
  try { localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles.filter((p) => !p.builtIn))); } catch {}
}

function loadActiveProfileId(): string | null {
  try { return localStorage.getItem(ACTIVE_PROFILE_KEY); } catch { return null; }
}
function saveActiveProfileId(id: string | null) {
  try { if (id) localStorage.setItem(ACTIVE_PROFILE_KEY, id); else localStorage.removeItem(ACTIVE_PROFILE_KEY); } catch {}
}

function loadDrafts(): { originalText: string; refinedText: string } {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    if (!raw) return { originalText: '', refinedText: '' };
    const p = JSON.parse(raw);
    return { originalText: typeof p.originalText === 'string' ? p.originalText : '', refinedText: typeof p.refinedText === 'string' ? p.refinedText : '' };
  } catch { return { originalText: '', refinedText: '' }; }
}
let draftTimer: number | null = null;
function scheduleSaveDrafts(get: () => WritingState) {
  if (draftTimer) window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(() => {
    try {
      const s = get();
      localStorage.setItem(DRAFTS_KEY, JSON.stringify({ originalText: s.originalText, refinedText: s.refinedText }));
    } catch {}
  }, 400);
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
  profiles: WritingProfile[];
  activeProfileId: string | null;

  setOriginalText: (value: string) => void;
  setRefinedText: (value: string) => void;
  updateControl: <K extends keyof WritingControls>(key: K, value: WritingControls[K]) => void;
  resetControls: () => void;
  runTransform: () => Promise<void>;
  runVariations: () => Promise<void>;
  setActiveVersion: (id: string) => void;
  rememberInstruction: (value: string) => void;
  selectProfile: (id: string) => void;
  saveProfile: (name: string) => void;
  updateActiveProfile: () => void;
  deleteProfile: (id: string) => void;
  restoreHistoryEntry: (id: string) => void;
  useRefinedAsOriginal: () => void;
  clearAll: () => void;
}

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const initialDrafts = loadDrafts();

export const useWritingStore = create<WritingState>((set, get) => ({
  originalText: initialDrafts.originalText,
  refinedText: initialDrafts.refinedText,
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
  profiles: loadProfiles(),
  activeProfileId: loadActiveProfileId(),

  setOriginalText: (value) => { set({ originalText: value }); scheduleSaveDrafts(get); },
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
    scheduleSaveDrafts(get);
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
      scheduleSaveDrafts(get);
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
      scheduleSaveDrafts(get);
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

  selectProfile: (id: string) => {
    const profile = get().profiles.find((p) => p.id === id);
    if (!profile) return;
    saveControls(profile.controls);
    saveActiveProfileId(id);
    set({ controls: profile.controls, activeProfileId: id });
  },

  saveProfile: (name: string) => {
    const clean = name.trim().slice(0, 40);
    if (!clean) return;
    const profile: WritingProfile = { id: makeId(), name: clean, controls: get().controls, updatedAt: new Date().toISOString() };
    const next = [...get().profiles, profile];
    saveCustomProfiles(next);
    saveActiveProfileId(profile.id);
    set({ profiles: next, activeProfileId: profile.id });
  },

  updateActiveProfile: () => {
    const { activeProfileId, profiles, controls } = get();
    if (!activeProfileId) return;
    const target = profiles.find((p) => p.id === activeProfileId);
    if (!target || target.builtIn) return;
    const next = profiles.map((p) => p.id === activeProfileId ? { ...p, controls, updatedAt: new Date().toISOString() } : p);
    saveCustomProfiles(next);
    set({ profiles: next });
  },

  deleteProfile: (id: string) => {
    const target = get().profiles.find((p) => p.id === id);
    if (!target || target.builtIn) return;
    const next = get().profiles.filter((p) => p.id !== id);
    saveCustomProfiles(next);
    const activeProfileId = get().activeProfileId === id ? null : get().activeProfileId;
    saveActiveProfileId(activeProfileId);
    set({ profiles: next, activeProfileId });
  },

  restoreHistoryEntry: (id: string) => {
    const entry = get().history.find((h) => h.id === id);
    if (!entry) return;
    saveControls(entry.controls);
    set({ originalText: entry.original, refinedText: entry.refined, controls: entry.controls, versions: [{ id: 'v1', label: 'Version 1', refined: entry.refined, note: 'Restored snapshot' }], activeVersionId: 'v1', notes: ['Restored from history.'], validation: null });
    scheduleSaveDrafts(get);
  },

  useRefinedAsOriginal: () => {
    const { refinedText } = get();
    if (!refinedText.trim()) return;
    set({ originalText: refinedText });
  },

  clearAll: () => { set({ originalText: '', refinedText: '', notes: [], error: null, versions: [], activeVersionId: null, validation: null }); scheduleSaveDrafts(get); },
}));
