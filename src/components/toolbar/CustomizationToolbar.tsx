import { useState } from 'react';
import {
  DEFAULT_CONTROLS,
  INTENSITY_OPTIONS,
  LENGTH_OPTIONS,
  STRUCTURE_OPTIONS,
  STYLE_OPTIONS,
  TONE_OPTIONS,
  VOCABULARY_OPTIONS,
} from '../../features/writing/constants.ts';
import type { WritingControls } from '../../features/writing/types.ts';
import { useWritingStore } from '../../store/useWritingStore.ts';
import styles from './CustomizationToolbar.module.css';

function isNonDefault(controls: WritingControls): boolean {
  return JSON.stringify(controls) !== JSON.stringify(DEFAULT_CONTROLS);
}

export function CustomizationToolbar() {
  const controls = useWritingStore((s) => s.controls);
  const updateControl = useWritingStore((s) => s.updateControl);
  const resetControls = useWritingStore((s) => s.resetControls);
  const runTransform = useWritingStore((s) => s.runTransform);
  const isTransforming = useWritingStore((s) => s.isTransforming);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const set = <K extends keyof WritingControls>(key: K, value: WritingControls[K]) => updateControl(key, value);
  const hasCustom = isNonDefault(controls);

  const selectedStyle = STYLE_OPTIONS.find((o) => o.value === controls.style);
  const selectedTone = TONE_OPTIONS.find((o) => o.value === controls.tone);

  return (
    <section className={styles.bar} aria-label="Writing controls">
      <div className={styles.rowTop}>
        <div className={styles.primaryGroup}>
          <div className={styles.pillField}>
            <span className={styles.pillLabel}>Style</span>
            <select className={styles.pillSelect} value={controls.style} onChange={(e) => set('style', e.target.value as WritingControls['style'])} aria-label="Writing style">
              {STYLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <div className={styles.pillField}>
            <span className={styles.pillLabel}>Tone</span>
            <select className={styles.pillSelect} value={controls.tone} onChange={(e) => set('tone', e.target.value as WritingControls['tone'])} aria-label="Tone of voice">
              {TONE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <div className={styles.summary}>
            <span className={styles.summaryText}>{selectedStyle?.description}</span>
            <span className={styles.summaryDot} aria-hidden="true">·</span>
            <span className={styles.summaryText}>{selectedTone?.example}</span>
          </div>
        </div>

        <div className={styles.primaryActions}>
          {hasCustom && <span className={styles.activeDot} title="Custom settings active" aria-label="Custom settings active" />}
          <button type="button" className={styles.resetBtn} onClick={resetControls} disabled={!hasCustom}>
            Reset to default
          </button>
          <button type="button" className={styles.transformBtn} onClick={() => void runTransform()} disabled={isTransforming}>
            {isTransforming ? 'Refining...' : 'Transform'}
          </button>
        </div>
      </div>

      <div className={styles.rowSecondary}>
        <label className={styles.field}>
          <span className={styles.label}>Vocabulary {controls.vocabulary !== DEFAULT_CONTROLS.vocabulary && <span className={styles.dot} />}</span>
          <select className={styles.select} value={controls.vocabulary} onChange={(e) => set('vocabulary', e.target.value as WritingControls['vocabulary'])}>
            {VOCABULARY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span className={styles.hint}>{VOCABULARY_OPTIONS.find((o) => o.value === controls.vocabulary)?.description}</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Sentence structure {controls.sentenceStructure !== DEFAULT_CONTROLS.sentenceStructure && <span className={styles.dot} />}</span>
          <select className={styles.select} value={controls.sentenceStructure} onChange={(e) => set('sentenceStructure', e.target.value as WritingControls['sentenceStructure'])}>
            {STRUCTURE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span className={styles.hint}>{STRUCTURE_OPTIONS.find((o) => o.value === controls.sentenceStructure)?.description}</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Length {controls.length !== DEFAULT_CONTROLS.length && <span className={styles.dot} />}</span>
          <select className={styles.select} value={controls.length} onChange={(e) => set('length', e.target.value as WritingControls['length'])}>
            {LENGTH_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span className={styles.hint}>{LENGTH_OPTIONS.find((o) => o.value === controls.length)?.description}</span>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Intensity {controls.intensity !== DEFAULT_CONTROLS.intensity && <span className={styles.dot} />}</span>
          <select className={styles.select} value={controls.intensity} onChange={(e) => set('intensity', e.target.value as WritingControls['intensity'])}>
            {INTENSITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span className={styles.hint}>{INTENSITY_OPTIONS.find((o) => o.value === controls.intensity)?.description}</span>
        </label>

        <div className={styles.advancedToggleWrap}>
          <button
            type="button"
            className={styles.advancedToggle}
            aria-expanded={showAdvanced}
            aria-controls="advanced-controls"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? 'Hide advanced' : 'Advanced controls'}
          </button>
        </div>
      </div>

      {showAdvanced && (
        <div id="advanced-controls" className={styles.advanced}>
          <label className={styles.check}><input type="checkbox" checked={controls.removeFillers} onChange={(e) => set('removeFillers', e.target.checked)} /><span>Remove filler phrases</span></label>
          <label className={styles.check}><input type="checkbox" checked={controls.fixSpacing} onChange={(e) => set('fixSpacing', e.target.checked)} /><span>Fix spacing & punctuation</span></label>
          <label className={styles.check}><input type="checkbox" checked={controls.adjustContractions} onChange={(e) => set('adjustContractions', e.target.checked)} /><span>Adjust contractions</span></label>
          <label className={styles.check}><input type="checkbox" checked={controls.flagPassiveVoice} onChange={(e) => set('flagPassiveVoice', e.target.checked)} /><span>Flag passive-voice hints</span></label>
        </div>
      )}
    </section>
  );
}
