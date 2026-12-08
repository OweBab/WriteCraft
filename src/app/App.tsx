import { useEffect, useState } from 'react';
import { CustomizationToolbar } from '../components/toolbar/CustomizationToolbar.tsx';
import { EditorWorkspace } from '../components/editor/EditorWorkspace.tsx';
import { useWritingStore } from '../store/useWritingStore.ts';
import styles from './App.module.css';

type Theme = 'dark' | 'light';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('writecraft_theme');
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function App() {
  const clearAll = useWritingStore((s) => s.clearAll);
  const originalText = useWritingStore((s) => s.originalText);
  const refinedText = useWritingStore((s) => s.refinedText);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [focusMode, setFocusMode] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('writecraft_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const exportText = (content: string, name: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  };

  const purgeLocalData = () => {
    if (!window.confirm('Purge all local WriteCraft data (drafts, settings, profiles, history)?')) return;
    ['writecraft_theme','writecraft_controls_v1','writecraft_recent_instructions_v1','writecraft_profiles_v1','writecraft_active_profile_v1','writecraft_drafts_v1'].forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  };

  return (
    <div className={styles.app}>
      <a className={styles.skipLink} href="#main">Skip to workspace</a>
      <header className={styles.topbar}>
        <div>
          <p className={styles.brand}>WriteCraft</p>
          <p className={styles.tag}>You write the meaning. This helps with the wording.</p>
        </div>
        <div className={styles.actions}>
          <button className={styles.ghost} type="button" onClick={() => setFocusMode((v) => !v)} aria-pressed={focusMode}>{focusMode ? 'Exit focus' : 'Focus mode'}</button>
          <button className={styles.ghost} type="button" onClick={() => exportText(refinedText || originalText, 'writecraft-export.txt')}>Export .txt</button>
          <button className={styles.ghost} type="button" onClick={() => exportText(refinedText || originalText, 'writecraft-export.md')}>Export .md</button>
          <button
            className={styles.ghost}
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'light' ? 'Dark mode' : 'Light mode'}
          </button>
          <button className={styles.ghost} type="button" onClick={clearAll}>Clear</button>
        </div>
      </header>

      <main id="main" className={styles.main}>
        {!focusMode && (
          <section className={styles.intro}>
            <p className={styles.eyebrow}>Writing workspace</p>
            <h1 className={styles.title}>Refine your writing</h1>
            <p className={styles.sub}>
              Paste your draft on the left, choose how you want it to sound, and generate a refined version on the right.
              Your original text stays untouched until you decide to use it.
            </p>
          </section>
        )}

        <CustomizationToolbar />
        <EditorWorkspace />

        {!focusMode && (
          <details className={styles.shortcuts}>
            <summary className={styles.shortcutsSummary}>Keyboard shortcuts</summary>
            <p className={styles.shortcutLine}><strong>Ctrl/⌘ + Enter</strong> — Transform/refine</p>
            <p className={styles.shortcutLine}><strong>Ctrl/⌘ + Shift + C</strong> — Copy active editor text</p>
            <p className={styles.shortcutLine}><strong>Ctrl/⌘ + Shift + M</strong> — Move refined text to original</p>
            <p className={styles.shortcutLine}><strong>Esc</strong> — Close sentence alternatives popover</p>
          </details>
        )}

        {!focusMode && (
          <details className={styles.shortcuts}>
            <summary className={styles.shortcutsSummary}>Data & sync</summary>
            <p className={styles.shortcutLine}><strong>Storage:</strong> Local-only (this browser). Drafts, settings, profiles, and recent instructions are saved locally.</p>
            <p className={styles.shortcutLine}><strong>Cloud sync:</strong> Not configured (optional). The app works fully without an account.</p>
            <p className={styles.shortcutLine}><strong>Privacy:</strong> Server transform mode is ephemeral by default; no text is stored in request logs.</p>
            <button className={styles.ghost} type="button" onClick={purgeLocalData}>Purge local data</button>
          </details>
        )}
      </main>

      {!focusMode && (
        <footer className={styles.footer}>
          <p>Local-first by default. Your drafts stay in your browser. Server transforms (when enabled) are ephemeral and not used for model training. No new facts added.</p>
        </footer>
      )}
    </div>
  );
}
