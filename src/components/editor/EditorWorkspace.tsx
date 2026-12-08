import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent as ReactClipboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useWritingStore } from '../../store/useWritingStore.ts';
import { EditorPane } from './EditorPane.tsx';
import { buildMergedText, diffWords, toChangeChunks } from '../../features/writing/diff.ts';
import styles from './EditorWorkspace.module.css';

function getMetrics(text: string) {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const chars = text.length;
  const sentences = trimmed ? (trimmed.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).filter(s => s.trim()).length : 0;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 225));
  const readingLabel = words === 0 ? '0 min read' : `${readingMinutes} min read`;
  return `${words} words · ${chars} chars · ${sentences} sentences · ${readingLabel}`;
}

type MobileView = 'original' | 'refined';

function cleanPastedText(plain: string, html?: string): string {
  if (!html) return plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const body = doc.body;
    const blocks: string[] = [];

    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.textContent?.replace(/\s+/g, ' ') ?? '';
        if (value) blocks.push(value);
        return;
      }
      if (!(node instanceof HTMLElement)) return;
      const tag = node.tagName.toLowerCase();

      if (tag === 'br') { blocks.push('\n'); return; }
      if (tag === 'li') {
        const text = node.textContent?.replace(/\s+/g, ' ').trim() ?? '';
        if (text) blocks.push(`- ${text}\n`);
        return;
      }
      if (['p', 'div', 'section', 'article', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre'].includes(tag)) {
        Array.from(node.childNodes).forEach(walk);
        blocks.push('\n\n');
        return;
      }
      if (tag === 'ul' || tag === 'ol') {
        Array.from(node.childNodes).forEach(walk);
        blocks.push('\n');
        return;
      }
      Array.from(node.childNodes).forEach(walk);
    };

    Array.from(body.childNodes).forEach(walk);
    const cleaned = blocks
      .join('')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return cleaned || plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  } catch {
    return plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }
}

export function EditorWorkspace() {
  const originalText = useWritingStore((s) => s.originalText);
  const refinedText = useWritingStore((s) => s.refinedText);
  const setOriginalText = useWritingStore((s) => s.setOriginalText);
  const setRefinedText = useWritingStore((s) => s.setRefinedText);
  const runTransform = useWritingStore((s) => s.runTransform);
  const runVariations = useWritingStore((s) => s.runVariations);
  const isTransforming = useWritingStore((s) => s.isTransforming);
  const isGeneratingVariations = useWritingStore((s) => s.isGeneratingVariations);
  const versions = useWritingStore((s) => s.versions);
  const activeVersionId = useWritingStore((s) => s.activeVersionId);
  const setActiveVersion = useWritingStore((s) => s.setActiveVersion);
  const validation = useWritingStore((s) => s.validation);
  const notes = useWritingStore((s) => s.notes);
  const error = useWritingStore((s) => s.error);
  const history = useWritingStore((s) => s.history);
  const restoreHistoryEntry = useWritingStore((s) => s.restoreHistoryEntry);

  const [leftWidth, setLeftWidth] = useState(50);
  const [syncScroll, setSyncScroll] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('original');
  const [isNarrow, setIsNarrow] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [undoOriginal, setUndoOriginal] = useState<string | null>(null);
  const [undoRefined, setUndoRefined] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ pane: 'original' | 'refined'; start: number; end: number; text: string } | null>(null);
  const [alts, setAlts] = useState<{ id: string; tag: string; refined: string }[]>([]);
  const [altsLoading, setAltsLoading] = useState(false);
  const [altsOpen, setAltsOpen] = useState(false);
  const [altIndex, setAltIndex] = useState(0);
  const [compareMode, setCompareMode] = useState(false);
  const [diffDecisions, setDiffDecisions] = useState<Record<number, 'accept' | 'reject'>>({});
  const [showHistory, setShowHistory] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const leftRef = useRef<HTMLTextAreaElement | null>(null);
  const rightRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollingRef = useRef<'left' | 'right' | null>(null);
  const toastTimer = useRef<number | null>(null);
  const origUndo = useRef<string[]>([]);
  const origRedo = useRef<string[]>([]);
  const refUndo = useRef<string[]>([]);
  const refRedo = useRef<string[]>([]);
  const lastOrig = useRef(originalText);
  const lastRef = useRef(refinedText);
  const skipTrack = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 980px)');
    const update = () => setIsNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const copyText = useCallback(async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`);
    } catch {
      showToast('Copy failed');
    }
  }, [showToast]);

  const clearOriginal = () => {
    if (!originalText) return;
    setUndoOriginal(originalText);
    setOriginalText('');
    showToast('Original cleared');
  };

  const clearRefined = () => {
    if (!refinedText) return;
    setUndoRefined(refinedText);
    setRefinedText('');
    showToast('Refined cleared');
  };

  const undo = (pane: 'original' | 'refined') => {
    const stack = pane === 'original' ? origUndo : refUndo;
    const redo = pane === 'original' ? origRedo : refRedo;
    const current = pane === 'original' ? originalText : refinedText;
    const prev = stack.current.pop();
    if (prev === undefined) return;
    redo.current.push(current);
    skipTrack.current = true;
    if (pane === 'original') setOriginalText(prev); else setRefinedText(prev);
  };
  const redo = (pane: 'original' | 'refined') => {
    const stack = pane === 'original' ? origUndo : refUndo;
    const redoStack = pane === 'original' ? origRedo : refRedo;
    const current = pane === 'original' ? originalText : refinedText;
    const next = redoStack.current.pop();
    if (next === undefined) return;
    stack.current.push(current);
    skipTrack.current = true;
    if (pane === 'original') setOriginalText(next); else setRefinedText(next);
  };

  const moveRefinedToLeft = useCallback(() => {
    if (!refinedText.trim()) return;
    setUndoOriginal(originalText);
    setOriginalText(refinedText);
    showToast('Moved refined text to original');
  }, [originalText, refinedText, setOriginalText, showToast]);

  const captureSelection = (pane: 'original' | 'refined') => {
    const el = pane === 'original' ? leftRef.current : rightRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const value = pane === 'original' ? originalText : refinedText;
    const text = value.slice(start, end).trim();
    if (text.length < 3) {
      setSelection(null);
      setAltsOpen(false);
      setAlts([]);
      return;
    }
    setSelection({ pane, start, end, text: value.slice(start, end) });
    setAlts([]);
    setAltIndex(0);
    setAltsOpen(true);
  };

  const fetchAlternatives = async () => {
    if (!selection) return;
    setAltsLoading(true);
    try {
      const value = selection.pane === 'original' ? originalText : refinedText;
      const contextBefore = value.slice(Math.max(0, selection.start - 180), selection.start);
      const contextAfter = value.slice(selection.end, Math.min(value.length, selection.end + 180));
      const res = await fetch('/api/alternatives/sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentence: selection.text, contextBefore, contextAfter, controls: useWritingStore.getState().controls }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || 'Could not load alternatives.');
      const items = (data?.alternatives || []).map((a: any) => ({ id: a.id, tag: a.tag, refined: a.refined }));
      // local fallback if server empty
      setAlts(items.length ? items : [{ id: 's1', tag: 'Original', refined: selection.text }]);
      setAltIndex(0);
    } catch {
      // Local fallback
      const base = selection.text.trim();
      const altItems = [
        { id: 's1', tag: 'Original', refined: base },
        { id: 's2', tag: 'More direct', refined: base.replace(/\b(I think|maybe|perhaps)\b\s*/gi, '').replace(/\s{2,}/g, ' ').trim() },
        { id: 's3', tag: 'Punchier', refined: base.replace(/\b(very|really|actually|just)\s+/gi, '').trim() },
      ].filter((v, i, arr) => arr.findIndex(x => x.refined.toLowerCase() === v.refined.toLowerCase()) === i);
      setAlts(altItems);
      setAltIndex(0);
    } finally {
      setAltsLoading(false);
    }
  };

  const applyAlternative = useCallback((altText: string) => {
    if (!selection) return;
    const pane = selection.pane;
    const value = pane === 'original' ? originalText : refinedText;
    const next = value.slice(0, selection.start) + altText + value.slice(selection.end);
    if (pane === 'original') {
      setUndoOriginal(originalText);
      setOriginalText(next);
    } else {
      setUndoRefined(refinedText);
      setRefinedText(next);
    }
    setSelection(null);
    setAlts([]);
    setAltsOpen(false);
    showToast('Sentence replaced');
  }, [selection, originalText, refinedText, setOriginalText, setRefinedText, showToast]);

  const diff = (() => {
    if (!originalText.trim() && !refinedText.trim()) return 'No changes yet.';
    if (!refinedText.trim()) return 'Original is ready. Click “Refine text” to generate a draft.';
    if (originalText === refinedText) return 'No differences (the text is unchanged).';
    const a = originalText.trim() ? originalText.trim().split(/\s+/).length : 0;
    const b = refinedText.trim() ? refinedText.trim().split(/\s+/).length : 0;
    const delta = b - a;
    if (delta === 0) return 'Refined version updated (same word count).';
    if (delta < 0) return `Refined version is ${Math.abs(delta)} word${Math.abs(delta) === 1 ? '' : 's'} shorter.`;
    return `Refined version is ${delta} word${delta === 1 ? '' : 's'} longer.`;
  })();

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    e.preventDefault();
    const container = containerRef.current;
    const rect = container.getBoundingClientRect();

    const onMove = (ev: PointerEvent) => {
      const x = ev.clientX - rect.left;
      const pct = (x / rect.width) * 100;
      const clamped = Math.min(68, Math.max(32, pct));
      setLeftWidth(clamped);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const syncFrom = (source: 'left' | 'right') => {
    if (!syncScroll) return;
    if (scrollingRef.current && scrollingRef.current !== source) return;

    const from = source === 'left' ? leftRef.current : rightRef.current;
    const to = source === 'left' ? rightRef.current : leftRef.current;
    if (!from || !to) return;

    scrollingRef.current = source;
    const maxFrom = from.scrollHeight - from.clientHeight;
    const maxTo = to.scrollHeight - to.clientHeight;
    const ratio = maxFrom > 0 ? from.scrollTop / maxFrom : 0;
    to.scrollTop = ratio * (maxTo > 0 ? maxTo : 0);

    window.requestAnimationFrame(() => {
      scrollingRef.current = null;
    });
  };

  const handlePaste = (
    e: ReactClipboardEvent<HTMLTextAreaElement>,
    currentValue: string,
    setValue: (v: string) => void,
  ) => {
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');
    if (!html) return; // let normal paste happen

    e.preventDefault();
    const cleaned = cleanPastedText(plain, html);
    const target = e.currentTarget;
    const start = target.selectionStart ?? currentValue.length;
    const end = target.selectionEnd ?? currentValue.length;
    const next = currentValue.slice(0, start) + cleaned + currentValue.slice(end);
    setValue(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (altsOpen && alts.length > 0) {
        const target = e.target as HTMLElement | null;
        const typing = target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);
        if (e.key === 'Escape') { setAltsOpen(false); setAlts([]); setSelection(null); return; }
        if (!typing) {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAltIndex((i) => Math.min(alts.length - 1, i + 1)); return; }
          if (e.key === 'ArrowUp') { e.preventDefault(); setAltIndex((i) => Math.max(0, i - 1)); return; }
          if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); const a = alts[altIndex]; if (a) applyAlternative(a.refined); return; }
        }
      }

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        void runTransform();
      }
      if (e.shiftKey && e.key.toLowerCase() === 'c') {
        const active = document.activeElement;
        if (active === leftRef.current) {
          e.preventDefault();
          void copyText(originalText, 'Original');
        } else {
          e.preventDefault();
          void copyText(refinedText, 'Refined');
        }
      }
      if (e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        moveRefinedToLeft();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [originalText, refinedText, runTransform, moveRefinedToLeft, copyText, altsOpen, alts, altIndex, applyAlternative]);

  const diffChunks = useMemo(() => toChangeChunks(diffWords(originalText, refinedText)), [originalText, refinedText]);
  const changeIndexes = useMemo(() => diffChunks.map((c, i) => (c.kind === 'change' ? i : -1)).filter((i) => i >= 0), [diffChunks]);
  const mergedCompareText = useMemo(() => buildMergedText(diffChunks, diffDecisions), [diffChunks, diffDecisions]);

  useEffect(() => { setDiffDecisions({}); }, [originalText, refinedText]);

  useEffect(() => {
    if (skipTrack.current) { lastOrig.current = originalText; return; }
    if (originalText !== lastOrig.current) {
      origUndo.current.push(lastOrig.current);
      if (origUndo.current.length > 50) origUndo.current.shift();
      origRedo.current = [];
      lastOrig.current = originalText;
    }
  }, [originalText]);
  useEffect(() => {
    if (skipTrack.current) { lastRef.current = refinedText; skipTrack.current = false; return; }
    if (refinedText !== lastRef.current) {
      refUndo.current.push(lastRef.current);
      if (refUndo.current.length > 50) refUndo.current.shift();
      refRedo.current = [];
      lastRef.current = refinedText;
    }
  }, [refinedText]);

  const setDecision = (idx: number, decision: 'accept' | 'reject') => setDiffDecisions((d) => ({ ...d, [idx]: decision }));
  const acceptAll = () => setDiffDecisions(Object.fromEntries(changeIndexes.map((i) => [i, 'accept'])));
  const rejectAll = () => setDiffDecisions(Object.fromEntries(changeIndexes.map((i) => [i, 'reject'])));
  const applyMerged = () => { setRefinedText(mergedCompareText); setCompareMode(false); showToast('Comparison result applied'); };

  const showOriginal = !isNarrow || mobileView === 'original';
  const showRefined = !isNarrow || mobileView === 'refined';

  return (
    <section className={styles.panel}>
      <div className={styles.workspaceTop}>
        <div className={styles.workspaceTabs}>
          {isNarrow && (
            <div className={styles.tabGroup} aria-label="Editor view">
              <button
                type="button"
                className={`${styles.tab} ${mobileView === 'original' ? styles.tabActive : ''}`}
                aria-pressed={mobileView === 'original'}
                onClick={() => setMobileView('original')}
              >
                Original
              </button>
              <button
                type="button"
                className={`${styles.tab} ${mobileView === 'refined' ? styles.tabActive : ''}`}
                aria-pressed={mobileView === 'refined'}
                onClick={() => setMobileView('refined')}
              >
                Refined
              </button>
            </div>
          )}
        </div>
        <div className={styles.topRight}>
          <p className={styles.shortcutHint}>Ctrl/⌘ + Enter refine</p>
          <button
            type="button"
            className={`${styles.ghostBtn} ${compareMode ? styles.ghostBtnActive : ''}`}
            onClick={() => setCompareMode((v) => !v)}
            aria-pressed={compareMode}
            title="Compare original and refined text"
          >
            {compareMode ? 'Hide compare' : 'Compare'}
          </button>
          <button
            type="button"
            className={styles.ghostBtn}
            onClick={() => void runVariations()}
            disabled={isTransforming || isGeneratingVariations}
            title="Generate 3 variations with the same settings"
          >
            {isGeneratingVariations ? 'Generating versions…' : '3 versions'}
          </button>
          <label className={styles.syncToggle}>
            <input type="checkbox" checked={syncScroll} onChange={(e) => setSyncScroll(e.target.checked)} />
            <span>Sync scroll</span>
          </label>
        </div>
      </div>

      {altsOpen && selection && (
        <div className={styles.altPopover} role="dialog" aria-label="Sentence alternatives">
          <div className={styles.altHead}>
            <p className={styles.altTitle}>Sentence alternatives</p>
            <button type="button" className={styles.textBtn} onClick={() => { setAltsOpen(false); setAlts([]); }}>Close</button>
          </div>
          <p className={styles.altSelection}>"{selection.text.slice(0, 140)}{selection.text.length > 140 ? '…' : ''}"</p>
          <div className={styles.altActions}>
            <button type="button" className={styles.ghostBtn} onClick={() => void fetchAlternatives()} disabled={altsLoading}>
              {altsLoading ? 'Loading…' : (alts.length ? 'Refresh alternatives' : 'Show alternatives')}
            </button>
            {alts.length > 1 && <span className={styles.altHint}>Use ↑/↓ and Enter to apply</span>}
          </div>
          {alts.length > 0 && (
            <ul className={styles.altList}>
              {alts.map((a, i) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className={`${styles.altItem} ${i === altIndex ? styles.altItemActive : ''}`}
                    onMouseEnter={() => setAltIndex(i)}
                    onClick={() => applyAlternative(a.refined)}
                  >
                    <span className={styles.altTag}>{a.tag}</span>
                    <span className={styles.altText}>{a.refined}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div
        ref={containerRef}
        className={styles.grid}
        style={!isNarrow ? { gridTemplateColumns: `${leftWidth}% 10px ${100 - leftWidth}%` } : undefined}
      >
        {showOriginal && (
          <div className={styles.paneWrap}>
            <EditorPane
              id="originalText"
              label="Original"
              value={originalText}
              placeholder="Write or paste your draft here..."
              onChange={setOriginalText}
              stats={getMetrics(originalText)}
              textareaRef={leftRef}
              onScroll={() => syncFrom('left')}
              onPaste={(e) => handlePaste(e, originalText, setOriginalText)}
              onSelect={() => captureSelection('original')}
              onMouseUp={() => captureSelection('original')}
              onKeyUp={() => captureSelection('original')}
              footerActions={
                <div className={styles.footerActions}>
                  <button type="button" className={styles.textBtn} onClick={() => undo('original')}>Undo</button>
                  <button type="button" className={styles.textBtn} onClick={() => redo('original')}>Redo</button>
                  <button type="button" className={styles.textBtn} onClick={() => void copyText(originalText, 'Original')}>Copy</button>
                  <button type="button" className={styles.textBtn} onClick={clearOriginal}>Clear</button>
                  {undoOriginal !== null && (
                    <button type="button" className={styles.textBtn} onClick={() => { setOriginalText(undoOriginal); setUndoOriginal(null); showToast('Original restored'); }}>Undo clear</button>
                  )}
                </div>
              }
            />
            {!originalText.trim() && <p className={styles.emptyHint}>Start with your own words. Paste a draft or type directly.</p>}
          </div>
        )}

        {!isNarrow && (
          <div
            className={styles.splitter}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize editor panels"
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setLeftWidth((v) => Math.max(32, v - 2));
              if (e.key === 'ArrowRight') setLeftWidth((v) => Math.min(68, v + 2));
            }}
          >
            <span className={styles.splitterGrip} aria-hidden="true" />
          </div>
        )}

        {showRefined && (
          <div className={styles.paneWrap}>
            {versions.length > 0 && (
              <div className={styles.versionBar} aria-label="Version switcher">
                <div className={styles.versionTabs}>
                  {versions.map((v, i) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`${styles.versionTab} ${activeVersionId === v.id ? styles.versionTabActive : ''}`}
                      aria-pressed={activeVersionId === v.id}
                      onClick={() => setActiveVersion(v.id)}
                      title={v.note || `Version ${i + 1}`}
                    >
                      Version {i + 1}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={styles.versionAction}
                  onClick={() => void runVariations()}
                  disabled={isGeneratingVariations || isTransforming}
                >
                  {isGeneratingVariations ? 'Regenerating…' : 'Regenerate'}
                </button>
              </div>
            )}
            <EditorPane
              id="refinedText"
              label="Refined"
              value={refinedText}
              placeholder="Your refined text will appear here..."
              onChange={setRefinedText}
              stats={getMetrics(refinedText)}
              textareaRef={rightRef}
              onScroll={() => syncFrom('right')}
              onPaste={(e) => handlePaste(e, refinedText, setRefinedText)}
              onSelect={() => captureSelection('refined')}
              onMouseUp={() => captureSelection('refined')}
              onKeyUp={() => captureSelection('refined')}
              footerActions={
                <div className={styles.footerActions}>
                  <span className={styles.deltaBadge}>{(() => {
                    const a = originalText.trim() ? originalText.trim().split(/\s+/).length : 0;
                    const b = refinedText.trim() ? refinedText.trim().split(/\s+/).length : 0;
                    const d = b - a;
                    const pct = a === 0 ? 0 : Math.round((d / a) * 100);
                    const sign = d > 0 ? '+' : '';
                    return `${sign}${pct}% · ${b} words`;
                  })()}</span>
                  <button type="button" className={styles.textBtn} onClick={() => undo('refined')}>Undo</button>
                  <button type="button" className={styles.textBtn} onClick={() => redo('refined')}>Redo</button>
                  <button type="button" className={styles.textBtn} onClick={() => void copyText(refinedText, 'Refined')}>Copy</button>
                  <button type="button" className={styles.textBtn} onClick={moveRefinedToLeft}>Move to left</button>
                  <button type="button" className={styles.textBtn} onClick={clearRefined}>Clear</button>
                  {undoRefined !== null && (
                    <button type="button" className={styles.textBtn} onClick={() => { setRefinedText(undoRefined); setUndoRefined(null); showToast('Refined restored'); }}>Undo clear</button>
                  )}
                </div>
              }
            />
            {!refinedText.trim() && <p className={styles.emptyHint}>The refined version will appear here. Your original text is never overwritten automatically.</p>}
          </div>
        )}
      </div>

      {compareMode && (
        <div className={styles.comparePanel}>
          <div className={styles.comparePanelHead}>
            <div>
              <h2 className={styles.notesTitle}>Comparison mode</h2>
              <p className={styles.notesSub}>Review changes between Original and Refined. Accept or reject each change.</p>
            </div>
            <div className={styles.compareActions}>
              <button type="button" className={styles.textBtn} onClick={acceptAll}>Accept all</button>
              <button type="button" className={styles.textBtn} onClick={rejectAll}>Reject remaining</button>
              <button type="button" className={styles.ghostBtn} onClick={applyMerged}>Apply result</button>
            </div>
          </div>
          <div className={styles.diffView} aria-label="Diff view">
            {diffChunks.length === 0 ? <p className={styles.muted}>No text to compare.</p> : diffChunks.map((chunk, idx) => {
              if (chunk.kind === 'equal') return <span key={idx}>{chunk.text}</span>;
              const decision = diffDecisions[idx] ?? 'accept';
              return (
                <span key={idx} className={styles.changeWrap}>
                  {chunk.del && <span className={`${styles.diffDel} ${decision === 'reject' ? styles.diffSelected : ''}`}>{chunk.del}</span>}
                  {chunk.add && <span className={`${styles.diffAdd} ${decision === 'accept' ? styles.diffSelected : ''}`}>{chunk.add}</span>}
                  <span className={styles.changeControls}>
                    <button type="button" className={styles.miniBtn} onClick={() => setDecision(idx, 'accept')} aria-pressed={decision === 'accept'}>Accept</button>
                    <button type="button" className={styles.miniBtn} onClick={() => setDecision(idx, 'reject')} aria-pressed={decision === 'reject'}>Reject</button>
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className={styles.compareBar}>
        <p className={styles.compareNote}>{error ?? diff}</p>
        <p className={styles.shortcutHint}>Shortcuts: Ctrl/⌘+Enter refine · Ctrl/⌘+Shift+C copy · Ctrl/⌘+Shift+M move to left</p>
      </div>

      <div className={styles.historyDrawer}>
        <div className={styles.notesHead}>
          <h2 className={styles.notesTitle}>Transformation history</h2>
          <button type="button" className={styles.textBtn} onClick={() => setShowHistory((v) => !v)}>{showHistory ? 'Hide' : 'Show'}</button>
        </div>
        {showHistory && (
          history.length === 0 ? <p className={styles.muted}>No transformations yet.</p> : (
            <ul className={styles.historyList}>
              {history.map((h) => (
                <li key={h.id} className={styles.historyItem}>
                  <div>
                    <p className={styles.historyMeta}>{new Date(h.createdAt).toLocaleString()} · {h.controls.style} / {h.controls.tone} · {h.controls.intensity}</p>
                    <p className={styles.historyPreview}>{h.refined.slice(0, 140)}{h.refined.length > 140 ? '…' : ''}</p>
                  </div>
                  <button type="button" className={styles.ghostBtn} onClick={() => restoreHistoryEntry(h.id)}>Restore</button>
                </li>
              ))}
            </ul>
          )
        )}
      </div>

      <div className={styles.notes}>
        <div className={styles.notesHead}>
          <h2 className={styles.notesTitle}>Notes & checks</h2>
          <p className={styles.notesSub}>Review notes, validation, and transparency.</p>
        </div>
        {validation?.semanticDrift?.flagged && (
          <p className={styles.driftWarning}>
            Meaning-check: this heavy rewrite changed structure/length significantly (sentences {validation.semanticDrift.sourceSentences} → {validation.semanticDrift.outputSentences}, words {validation.semanticDrift.sourceWords} → {validation.semanticDrift.outputWords}). Please review.
          </p>
        )}
        {validation?.warnings && validation.warnings.length > 0 && (
          <ul className={styles.warningList}>
            {validation.warnings.map((w, i) => <li key={i} className={styles.warningItem}>{w}</li>)}
          </ul>
        )}
        {notes.length === 0 ? (
          <p className={styles.muted}>Run a refinement to see notes.</p>
        ) : (
          <ul className={styles.noteList}>
            {notes.map((note, i) => (
              <li key={i} className={styles.noteItem}>{note}</li>
            ))}
          </ul>
        )}
        <p className={styles.privacyNote}>
          Transparency: text is processed for refinement only. This server mode is configured as ephemeral (no training on your text). When no server is available, WriteCraft falls back to local deterministic edits in your browser.
        </p>
      </div>

      <div className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {isTransforming ? 'Refining text…' : isGeneratingVariations ? 'Generating variations…' : ''}
      </div>
      {toast && <div className={styles.toast} role="status" aria-live="polite">{toast}</div>}
    </section>
  );
}
