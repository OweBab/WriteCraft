import type { ReactNode, RefObject } from 'react';
import styles from './EditorPane.module.css';

interface EditorPaneProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  stats: string;
  action?: ReactNode;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onScroll?: () => void;
}

export function EditorPane({
  id,
  label,
  value,
  placeholder,
  onChange,
  stats,
  action,
  textareaRef,
  onScroll,
}: EditorPaneProps) {
  return (
    <div className={styles.col}>
      <div className={styles.head}>
        <label className={styles.label} htmlFor={id}>{label}</label>
        <div className={styles.right}>
          <span className={styles.meta}>{stats}</span>
          {action}
        </div>
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        className={styles.textarea}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onScroll={onScroll}
        spellCheck={true}
      />
    </div>
  );
}
