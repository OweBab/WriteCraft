import { TONE_OPTIONS, getToneStyleHint } from '../../features/writing/constants.ts';
import type { WritingControls } from '../../features/writing/types.ts';
import styles from './ToneMatrix.module.css';

interface ToneMatrixProps {
  style: WritingControls['style'];
  tone: WritingControls['tone'];
  preserveOriginalTone: boolean;
  onToneChange: (tone: WritingControls['tone']) => void;
  onPreserveChange: (value: boolean) => void;
}

export function ToneMatrix({ style, tone, preserveOriginalTone, onToneChange, onPreserveChange }: ToneMatrixProps) {
  const hint = getToneStyleHint(style, tone, preserveOriginalTone);
  const selected = TONE_OPTIONS.find((o) => o.value === tone);

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div className={styles.headLeft}>
          <span className={styles.label}>Tone of voice</span>
          <span className={styles.sub}>
            {preserveOriginalTone ? 'Original tone locked' : selected ? `${selected.label}: ${selected.descriptor}` : 'Choose a tone'}
          </span>
        </div>
        <label className={styles.lock}>
          <input
            type="checkbox"
            checked={preserveOriginalTone}
            onChange={(e) => onPreserveChange(e.target.checked)}
          />
          <span className={styles.lockText}>
            <span className={styles.lockTitle}>Preserve original tone</span>
            <span className={styles.lockSub}>Keep emotional temperature; clean structure only</span>
          </span>
        </label>
      </div>

      <div className={styles.matrix} role="radiogroup" aria-label="Tone of voice">
        {TONE_OPTIONS.map((option) => {
          const active = option.value === tone;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              className={`${styles.chip} ${active ? styles.chipActive : ''} ${preserveOriginalTone ? styles.chipMuted : ''}`}
              onClick={() => onToneChange(option.value)}
              title={option.example}
            >
              <span className={styles.chipLabel}>{option.label}</span>
              <span className={styles.chipDesc}>{option.descriptor}</span>
            </button>
          );
        })}
      </div>

      <p className={styles.hint} aria-live="polite">{hint}</p>
    </div>
  );
}
