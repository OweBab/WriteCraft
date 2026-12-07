import { FORMALITY_OPTIONS, INTENT_OPTIONS, LENGTH_OPTIONS, TONE_OPTIONS } from '../../features/writing/constants.ts';
import type { WritingControls } from '../../features/writing/types.ts';
import { useWritingStore } from '../../store/useWritingStore.ts';
import styles from './CustomizationToolbar.module.css';

export function CustomizationToolbar() {
  const controls = useWritingStore((s) => s.controls);
  const updateControl = useWritingStore((s) => s.updateControl);
  const runTransform = useWritingStore((s) => s.runTransform);
  const isTransforming = useWritingStore((s) => s.isTransforming);
  const useRefinedAsOriginal = useWritingStore((s) => s.useRefinedAsOriginal);

  const set = <K extends keyof WritingControls>(key: K, value: WritingControls[K]) => {
    updateControl(key, value);
  };

  return (
    <aside className={styles.panel}>
      <div className={styles.head}>
        <h2 className={styles.title}>Controls</h2>
        <p className={styles.sub}>Set the direction. Local edits only — no new facts.</p>
      </div>

      <div className={styles.group}>
        <label className={styles.label} htmlFor="tone">Tone</label>
        <select id="tone" className={styles.select} value={controls.tone} onChange={(e) => set('tone', e.target.value as WritingControls['tone'])}>
          {TONE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className={styles.group}>
        <label className={styles.label} htmlFor="intent">Intent</label>
        <select id="intent" className={styles.select} value={controls.intent} onChange={(e) => set('intent', e.target.value as WritingControls['intent'])}>
          {INTENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className={styles.group}>
        <label className={styles.label} htmlFor="length">Length</label>
        <select id="length" className={styles.select} value={controls.length} onChange={(e) => set('length', e.target.value as WritingControls['length'])}>
          {LENGTH_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className={styles.group}>
        <label className={styles.label} htmlFor="formality">Formality</label>
        <select id="formality" className={styles.select} value={controls.formality} onChange={(e) => set('formality', e.target.value as WritingControls['formality'])}>
          {FORMALITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className={styles.checks}>
        <label className={styles.check}><input type="checkbox" checked={controls.removeFillers} onChange={(e) => set('removeFillers', e.target.checked)} /><span>Remove filler phrases</span></label>
        <label className={styles.check}><input type="checkbox" checked={controls.fixSpacing} onChange={(e) => set('fixSpacing', e.target.checked)} /><span>Fix spacing & punctuation</span></label>
        <label className={styles.check}><input type="checkbox" checked={controls.adjustContractions} onChange={(e) => set('adjustContractions', e.target.checked)} /><span>Adjust contractions</span></label>
        <label className={styles.check}><input type="checkbox" checked={controls.flagPassiveVoice} onChange={(e) => set('flagPassiveVoice', e.target.checked)} /><span>Flag passive-voice hints</span></label>
      </div>

      <div className={styles.actions}>
        <button className={styles.primary} type="button" onClick={() => void runTransform()} disabled={isTransforming}>
          {isTransforming ? 'Refining...' : 'Refine text'}
        </button>
        <button className={styles.ghost} type="button" onClick={useRefinedAsOriginal}>
          Use refined as original
        </button>
      </div>
    </aside>
  );
}
