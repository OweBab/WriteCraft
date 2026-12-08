import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClipboardEvent as ReactClipboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useWritingStore } from '../../store/useWritingStore.ts';
import { EditorPane } from './EditorPane.tsx';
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

  const [leftWidth, setLeftWidth] = useState(50);
  const [syncScroll, setSyncScroll] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('original');
  const [isNarrow, setIsNarrow] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [undoOriginal, setUndoOriginal] = useState<string | null>(null);
  const [undoRefined, setUndoRefined] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const leftRef = useRef<HTMLTextAreaElement | null>(null);
  const rightRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollingRef = useRef<'left' | 'right' | null>(null);
  const toastTimer = useRef<number | null>(null);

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

  const moveRefinedToLeft = useCallback(() => {
    if (!refinedText.trim()) return;
    setUndoOriginal(originalText);
    setOriginalText(refinedText);
    showToast('Moved refined text to original');
  }, [originalText, refinedText, setOriginalText, showToast]);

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
  }, [originalText, refinedText, runTransform, moveRefinedToLeft, copyText]);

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
              footerActions={
                <div className={styles.footerActions}>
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
              footerActions={
                <div className={styles.footerActions}>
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

      <div className={styles.compareBar}>
        <p className={styles.compareNote}>{error ?? diff}</p>
        <p className={styles.shortcutHint}>Shortcuts: Ctrl/⌘+Enter refine · Ctrl/⌘+Shift+C copy · Ctrl/⌘+Shift+M move to left</p>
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

      {toast && <div className={styles.toast} role="status" aria-live="polite">{toast}</div>}
    </section>
  );
}
