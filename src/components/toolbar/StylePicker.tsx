import { useEffect, useMemo, useRef, useState } from 'react';
import { STYLE_CATEGORIES, STYLE_OPTIONS, STYLE_SAMPLE_SOURCE } from '../../features/writing/constants.ts';
import type { WritingStyle } from '../../features/writing/types.ts';
import styles from './StylePicker.module.css';

interface StylePickerProps {
  value: WritingStyle;
  onChange: (value: WritingStyle) => void;
}

export function StylePicker({ value, onChange }: StylePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selected = (STYLE_OPTIONS.find((o) => o.id === value) ?? STYLE_OPTIONS[0])!;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return STYLE_OPTIONS;
    return STYLE_OPTIONS.filter((o) => {
      const hay = `${o.label} ${o.category} ${o.description} ${o.guidance.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  const grouped = STYLE_CATEGORIES.map((category) => ({
    category,
    items: filtered.filter((o) => o.category === category),
  })).filter((g) => g.items.length > 0);

  return (
    <div className={styles.root} ref={rootRef}>
      <span className={styles.label}>Style</span>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Writing style: ${selected.label}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.triggerText}>
          <span className={styles.triggerValue}>{selected.label}</span>
          <span className={styles.triggerMeta}>{selected.category}</span>
        </span>
        <span className={styles.chevron} aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className={styles.panel} role="dialog" aria-label="Choose a writing style">
          <div className={styles.panelHead}>
            <div>
              <p className={styles.panelTitle}>Writing style</p>
              <p className={styles.panelSub}>Choose the structure and rhetorical framing for your draft.</p>
            </div>
          </div>

          <div className={styles.searchWrap}>
            <input
              ref={inputRef}
              className={styles.search}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search styles..."
              aria-label="Search writing styles"
            />
          </div>

          <div className={styles.sample}>
            <span className={styles.sampleLabel}>Sample source</span>
            <p className={styles.sampleText}>{STYLE_SAMPLE_SOURCE}</p>
          </div>

          <div className={styles.groups}>
            {grouped.length === 0 ? (
              <p className={styles.empty}>No styles match “{query}”.</p>
            ) : (
              grouped.map((group) => (
                <div key={group.category} className={styles.group}>
                  <p className={styles.groupTitle}>{group.category}</p>
                  <div className={styles.grid}>
                    {group.items.map((option) => {
                      const active = option.id === value;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          className={`${styles.card} ${active ? styles.cardActive : ''}`}
                          onClick={() => {
                            onChange(option.id);
                            setOpen(false);
                            setQuery('');
                          }}
                          aria-pressed={active}
                        >
                          <div className={styles.cardTop}>
                            <span className={styles.cardLabel}>{option.label}</span>
                            {active && <span className={styles.activePill}>Active</span>}
                          </div>
                          <p className={styles.cardDesc}>{option.description}</p>
                          <div className={styles.preview}>
                            <span className={styles.previewLabel}>Preview</span>
                            <p className={styles.previewText}>{option.preview}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
