import { useState } from 'react';
import {
  CUSTOM_INSTRUCTION_CHIPS,
  DEFAULT_CONTROLS,
  INTENSITY_OPTIONS,
  LENGTH_OPTIONS,
  STRUCTURE_OPTIONS,
  STYLE_OPTIONS,
  VOCABULARY_OPTIONS,
} from '../../features/writing/constants.ts';
import type { WritingControls } from '../../features/writing/types.ts';
import { useWritingStore } from '../../store/useWritingStore.ts';
import { StylePicker } from './StylePicker.tsx';
import { ToneMatrix } from './ToneMatrix.tsx';
import styles from './CustomizationToolbar.module.css';

function isNonDefault(controls: WritingControls): boolean {
  return JSON.stringify(controls) !== JSON.stringify(DEFAULT_CONTROLS);
}

type SliderOption<T extends string> = { value: T; label: string; description: string; tooltip: string };

function SliderField<T extends string>({
  label,
  value,
  options,
  onChange,
  isCustom,
}: {
  label: string;
  value: T;
  options: readonly SliderOption<T>[];
  onChange: (value: T) => void;
  isCustom: boolean;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const current = (options[index] ?? options[0])!;

  return (
    <label className={styles.sliderField} title={current.tooltip}>
      <div className={styles.sliderHead}>
        <span className={styles.label}>
          {label} {isCustom && <span className={styles.dot} />}
        </span>
        <span className={styles.sliderValue}>{current.label}</span>
      </div>
      <input
        className={styles.range}
        type="range"
        min={0}
        max={options.length - 1}
        step={1}
        value={index}
        onChange={(e) => {
          const next = options[Number(e.target.value)];
          if (next) onChange(next.value);
        }}
        aria-label={label}
      />
      <div className={styles.detents} aria-hidden="true">
        {options.map((o, i) => (
          <span key={o.value} className={`${styles.detent} ${i === index ? styles.detentActive : ''}`} />
        ))}
      </div>
      <div className={styles.sliderMeta}>
        <span className={styles.hint}>{current.description}</span>
      </div>
      <div className={styles.scaleLabels} aria-hidden="true">
        {options.map((o) => (
          <span key={o.value} className={styles.scaleLabel}>{o.label}</span>
        ))}
      </div>
    </label>
  );
}

export function CustomizationToolbar() {
  const controls = useWritingStore((s) => s.controls);
  const updateControl = useWritingStore((s) => s.updateControl);
  const resetControls = useWritingStore((s) => s.resetControls);
  const runTransform = useWritingStore((s) => s.runTransform);
  const isTransforming = useWritingStore((s) => s.isTransforming);
  const isGeneratingVariations = useWritingStore((s) => s.isGeneratingVariations);
  const recentInstructions = useWritingStore((s) => s.recentInstructions);
  const profiles = useWritingStore((s) => s.profiles);
  const activeProfileId = useWritingStore((s) => s.activeProfileId);
  const selectProfile = useWritingStore((s) => s.selectProfile);
  const saveProfile = useWritingStore((s) => s.saveProfile);
  const updateActiveProfile = useWritingStore((s) => s.updateActiveProfile);
  const deleteProfile = useWritingStore((s) => s.deleteProfile);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [profileName, setProfileName] = useState('');

  const set = <K extends keyof WritingControls>(key: K, value: WritingControls[K]) => updateControl(key, value);
  const hasCustom = isNonDefault(controls);

  const selectedStyle = STYLE_OPTIONS.find((o) => o.id === controls.style);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) || null;
  const profileModified = activeProfile ? JSON.stringify(activeProfile.controls) !== JSON.stringify(controls) : false;

  return (
    <section className={styles.bar} aria-label="Writing controls">
      <div className={styles.rowTop}>
        <div className={styles.primaryGroup}>
          <div className={styles.profileBox}>
            <span className={styles.pillLabel}>Profile</span>
            <div className={styles.profileRow}>
              <select className={styles.profileSelect} value={activeProfileId || ''} onChange={(e) => { if (e.target.value) selectProfile(e.target.value); }}>
                <option value="">Custom setup</option>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}{p.builtIn ? ' (built-in)' : ''}</option>)}
              </select>
              {activeProfile && !activeProfile.builtIn && <button type="button" className={styles.miniAction} onClick={() => deleteProfile(activeProfile.id)}>Delete</button>}
            </div>
            <div className={styles.profileRow}>
              <input className={styles.profileInput} type="text" placeholder="New profile name" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              <button type="button" className={styles.miniAction} onClick={() => { saveProfile(profileName); setProfileName(''); }}>Save as new</button>
              {activeProfile && !activeProfile.builtIn && profileModified && <button type="button" className={styles.miniAction} onClick={updateActiveProfile}>Update profile</button>}
            </div>
            {activeProfile && profileModified && <span className={styles.profileBadge}>Modified from “{activeProfile.name}”</span>}
          </div>

          <StylePicker value={controls.style} onChange={(value) => set('style', value)} />

          <div className={styles.summary}>
            <span className={styles.summaryText}>{selectedStyle?.description}</span>
            <span className={styles.summaryDot} aria-hidden="true">·</span>
            <span className={styles.summaryText}>Style and tone combine independently (88 pairings).</span>
          </div>
        </div>

        <div className={styles.primaryActions}>
          {hasCustom && <span className={styles.activeDot} title="Custom settings active" aria-label="Custom settings active" />}
          <button type="button" className={styles.resetBtn} onClick={resetControls} disabled={!hasCustom}>
            Reset to default
          </button>
          <button type="button" className={styles.transformBtn} onClick={() => void runTransform()} disabled={isTransforming || isGeneratingVariations}>
            {isTransforming ? 'Refining...' : 'Transform'}
          </button>
        </div>
      </div>

      <ToneMatrix
        style={controls.style}
        tone={controls.tone}
        preserveOriginalTone={controls.preserveOriginalTone}
        onToneChange={(value) => set('tone', value)}
        onPreserveChange={(value) => set('preserveOriginalTone', value)}
      />

      <div className={styles.slidersGrid}>
        <SliderField
          label="Vocabulary complexity"
          value={controls.vocabulary}
          options={VOCABULARY_OPTIONS}
          onChange={(v) => set('vocabulary', v)}
          isCustom={controls.vocabulary !== DEFAULT_CONTROLS.vocabulary}
        />
        <SliderField
          label="Sentence structure"
          value={controls.sentenceStructure}
          options={STRUCTURE_OPTIONS}
          onChange={(v) => set('sentenceStructure', v)}
          isCustom={controls.sentenceStructure !== DEFAULT_CONTROLS.sentenceStructure}
        />
        <label className={styles.sliderField} title="Set length target">
          <div className={styles.sliderHead}>
            <span className={styles.label}>Length { (controls.length !== DEFAULT_CONTROLS.length || controls.targetWordCount) && <span className={styles.dot} /> }</span>
            <span className={styles.sliderValue}>{LENGTH_OPTIONS.find(o => o.value === controls.length)?.label}</span>
          </div>
          <div className={styles.segmented}>
            {LENGTH_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={`${styles.segment} ${controls.length === o.value ? styles.segmentActive : ''}`}
                onClick={() => set('length', o.value)}
                aria-pressed={controls.length === o.value}
                title={o.tooltip}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className={styles.sliderMeta}>
            <span className={styles.hint}>{LENGTH_OPTIONS.find(o => o.value === controls.length)?.description}</span>
          </div>
          <div className={styles.targetRow}>
            <span className={styles.scaleLabel}>Target words (optional)</span>
            <input
              className={styles.targetInput}
              type="number"
              min={20}
              max={5000}
              placeholder="e.g. 150"
              value={controls.targetWordCount ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                set('targetWordCount', v ? Math.max(20, Math.min(5000, Math.round(Number(v)))) : null);
              }}
            />
          </div>
        </label>
        <SliderField
          label="Transformation intensity"
          value={controls.intensity}
          options={INTENSITY_OPTIONS}
          onChange={(v) => set('intensity', v)}
          isCustom={controls.intensity !== DEFAULT_CONTROLS.intensity}
        />
      </div>

      <div className={styles.instructionsBlock}>
        <div className={styles.instructionsHead}>
          <button
            type="button"
            className={styles.advancedToggle}
            aria-expanded={showInstructions}
            aria-controls="custom-instructions"
            onClick={() => setShowInstructions((v) => !v)}
          >
            {showInstructions ? 'Hide custom instructions' : 'Custom instructions'}
          </button>
          {controls.customInstructions.trim() && <span className={styles.instructionActive}>Instruction active</span>}
        </div>

        {showInstructions && (
          <div id="custom-instructions" className={styles.instructionsBody}>
            <p className={styles.instructionHint}>Add a plain-language directive. It will be applied with your selected style/tone while meaning-preservation guardrails stay enforced.</p>
            <div className={styles.chips}>
              {CUSTOM_INSTRUCTION_CHIPS.map((chip) => (
                <button key={chip} type="button" className={styles.chip} onClick={() => set('customInstructions', chip)}>
                  {chip}
                </button>
              ))}
            </div>
            <div className={styles.instructionRow}>
              <input
                className={styles.instructionInput}
                type="text"
                value={controls.customInstructions}
                onChange={(e) => set('customInstructions', e.target.value.slice(0, 500))}
                placeholder='e.g. "Replace passive verbs with active ones"'
                maxLength={500}
                aria-label="Custom instructions"
              />
              {recentInstructions.length > 0 && (
                <select
                  className={styles.recentSelect}
                  value=""
                  onChange={(e) => { if (e.target.value) set('customInstructions', e.target.value); }}
                  aria-label="Recent instructions"
                >
                  <option value="">Recent…</option>
                  {recentInstructions.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={styles.advancedRow}>
        <button
          type="button"
          className={styles.advancedToggle}
          aria-expanded={showAdvanced}
          aria-controls="advanced-controls"
          onClick={() => setShowAdvanced((v) => !v)}
        >
          {showAdvanced ? 'Hide advanced' : 'Advanced controls'}
        </button>
        <span className={styles.persistNote}>Settings are saved automatically.</span>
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
