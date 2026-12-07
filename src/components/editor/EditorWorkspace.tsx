import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useWritingStore } from '../../store/useWritingStore.ts';
import { EditorPane } from './EditorPane.tsx';
import styles from './EditorWorkspace.module.css';

function wordCount(text: string): string {
  const t = text.trim();
  const n = t ? t.split(/\s+/).length : 0;
  return n + ' word' + (n === 1 ? '' : 's');
}

type MobileView = 'original' | 'refined';

export function EditorWorkspace() {
  const originalText = useWritingStore((s) => s.originalText);
  const refinedText = useWritingStore((s) => s.refinedText);
  const setOriginalText = useWritingStore((s) => s.setOriginalText);
  const setRefinedText = useWritingStore((s) => s.setRefinedText);
  const notes = useWritingStore((s) => s.notes);
  const error = useWritingStore((s) => s.error);

  const [leftWidth, setLeftWidth] = useState(50);
  const [syncScroll, setSyncScroll] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('original');
  const [isNarrow, setIsNarrow] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const leftRef = useRef<HTMLTextAreaElement | null>(null);
  const rightRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollingRef = useRef<'left' | 'right' | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 980px)');
    const update = () => setIsNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const copyRefined = async () => {
    if (!refinedText) return;
    await navigator.clipboard.writeText(refinedText).catch(() => {});
  };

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
        <label className={styles.syncToggle}>
          <input
            type="checkbox"
            checked={syncScroll}
            onChange={(e) => setSyncScroll(e.target.checked)}
          />
          <span>Sync scroll</span>
        </label>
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
              stats={wordCount(originalText)}
              textareaRef={leftRef}
              onScroll={() => syncFrom('left')}
            />
            {!originalText.trim() && (
              <p className={styles.emptyHint}>Start with your own words. Paste a draft or type directly.</p>
            )}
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
            <EditorPane
              id="refinedText"
              label="Refined"
              value={refinedText}
              placeholder="Your refined text will appear here..."
              onChange={setRefinedText}
              stats={wordCount(refinedText)}
              textareaRef={rightRef}
              onScroll={() => syncFrom('right')}
              action={<button className={styles.copyBtn} type="button" onClick={() => void copyRefined()}>Copy</button>}
            />
            {!refinedText.trim() && (
              <p className={styles.emptyHint}>The refined version will appear here. Your original text is never overwritten automatically.</p>
            )}
          </div>
        )}
      </div>

      <div className={styles.compareBar}>
        <p className={styles.compareNote}>{error ?? diff}</p>
      </div>

      <div className={styles.notes}>
        <div className={styles.notesHead}>
          <h2 className={styles.notesTitle}>Notes & checks</h2>
          <p className={styles.notesSub}>Simple review notes from the local engine.</p>
        </div>
        {notes.length === 0 ? (
          <p className={styles.muted}>Run a refinement to see notes.</p>
        ) : (
          <ul className={styles.noteList}>
            {notes.map((note, i) => (
              <li key={i} className={styles.noteItem}>{note}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
