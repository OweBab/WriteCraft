import { CustomizationToolbar } from '../components/toolbar/CustomizationToolbar.tsx';
import { EditorWorkspace } from '../components/editor/EditorWorkspace.tsx';
import { useWritingStore } from '../store/useWritingStore.ts';
import styles from './App.module.css';

export function App() {
  const clearAll = useWritingStore((s) => s.clearAll);

  return (
    <div className={styles.app}>
      <header className={styles.topbar}>
        <div>
          <p className={styles.brand}>WriteCraft</p>
          <p className={styles.tag}>You write the meaning. This helps with the wording.</p>
        </div>
        <div className={styles.actions}>
          <button className={styles.ghost} type="button" onClick={clearAll}>Clear</button>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.intro}>
          <h1 className={styles.title}>Refine your writing</h1>
          <p className={styles.sub}>
            Paste your draft on the left, choose how you want it to sound, and generate a refined version on the right.
            Your original text stays untouched until you decide to use it.
          </p>
        </section>

        <div className={styles.workspace}>
          <CustomizationToolbar />
          <EditorWorkspace />
        </div>
      </main>

      <footer className={styles.footer}>
        <p>Local-first foundation. Deterministic edits only — no new facts added.</p>
      </footer>
    </div>
  );
}
