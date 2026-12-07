import { useWritingStore } from '../../store/useWritingStore.ts';
import { EditorPane } from './EditorPane.tsx';
import styles from './EditorWorkspace.module.css';

function wordCount(text: string): string {
  const t = text.trim();
  const n = t ? t.split(/\s+/).length : 0;
  return n + ' word' + (n === 1 ? '' : 's');
}

export function EditorWorkspace() {
  const originalText = useWritingStore((s) => s.originalText);
  const refinedText = useWritingStore((s) => s.refinedText);
  const setOriginalText = useWritingStore((s) => s.setOriginalText);
  const setRefinedText = useWritingStore((s) => s.setRefinedText);
  const notes = useWritingStore((s) => s.notes);
  const error = useWritingStore((s) => s.error);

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

  return (
    <section className={styles.panel}>
      <div className={styles.grid}>
        <EditorPane
          id="originalText"
          label="Original"
          value={originalText}
          placeholder="Write or paste your draft here..."
          onChange={setOriginalText}
          stats={wordCount(originalText)}
        />
        <EditorPane
          id="refinedText"
          label="Refined"
          value={refinedText}
          placeholder="Your refined text will appear here..."
          onChange={setRefinedText}
          stats={wordCount(refinedText)}
          action={<button className={styles.copyBtn} type="button" onClick={() => void copyRefined()}>Copy</button>}
        />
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
