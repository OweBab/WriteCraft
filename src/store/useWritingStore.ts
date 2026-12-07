import { create } from 'zustand';
import { DEFAULT_CONTROLS } from '../features/writing/constants.ts';
import type { HistoryEntry, TransformRequest, WritingControls } from '../features/writing/types.ts';
import { transformText } from '../services/api/transformService.ts';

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
  controls: DEFAULT_CONTROLS,
  isTransforming: false,
  error: null,
  notes: [],
  history: [],

  setOriginalText: (value) => set({ originalText: value }),
  setRefinedText: (value) => set({ refinedText: value }),

  updateControl: (key, value) =>
    set((state) => ({
      controls: {
        ...state.controls,
        [key]: value,
      },
    })),

  resetControls: () => set({ controls: DEFAULT_CONTROLS }),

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
