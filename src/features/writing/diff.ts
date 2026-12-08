export type DiffOp =
  | { type: 'equal'; text: string }
  | { type: 'add'; text: string }
  | { type: 'del'; text: string };

function tokenize(text: string): string[] {
  // Keep words and whitespace/punctuation as tokens for readable diffs.
  return text.match(/\S+\s*/g) || [];
}

export function diffWords(original: string, revised: string): DiffOp[] {
  const a = tokenize(original);
  const b = tokenize(revised);
  const n = a.length;
  const m = b.length;
  // LCS dp (O(n*m), fine for typical text lengths)
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    const row = dp[i]!;
    const nextRow = dp[i + 1]!;
    for (let j = m - 1; j >= 0; j--) {
      row[j] = a[i] === b[j] ? (nextRow[j + 1] ?? 0) + 1 : Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  const push = (type: DiffOp['type'], text: string) => {
    if (!text) return;
    const last = ops[ops.length - 1];
    if (last && last.type === type) last.text += text;
    else ops.push({ type, text } as DiffOp);
  };

  while (i < n && j < m) {
    const ai = a[i] ?? '';
    const bj = b[j] ?? '';
    if (ai === bj) {
      push('equal', ai);
      i++; j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      push('del', ai);
      i++;
    } else {
      push('add', bj);
      j++;
    }
  }
  while (i < n) { push('del', a[i] ?? ''); i++; }
  while (j < m) { push('add', b[j] ?? ''); j++; }
  return ops;
}

export type DiffChunk =
  | { kind: 'equal'; text: string }
  | { kind: 'change'; del: string; add: string };

export function toChangeChunks(ops: DiffOp[]): DiffChunk[] {
  const chunks: DiffChunk[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (!op) continue;
    if (op.type === 'equal') {
      chunks.push({ kind: 'equal', text: op.text });
      continue;
    }
    const next = ops[i + 1];
    if (op.type === 'del' && next?.type === 'add') {
      chunks.push({ kind: 'change', del: op.text, add: next.text });
      i++;
    } else if (op.type === 'add' && next?.type === 'del') {
      chunks.push({ kind: 'change', del: next.text, add: op.text });
      i++;
    } else if (op.type === 'del') {
      chunks.push({ kind: 'change', del: op.text, add: '' });
    } else {
      chunks.push({ kind: 'change', del: '', add: op.text });
    }
  }
  // merge adjacent equal chunks
  const merged: DiffChunk[] = [];
  for (const c of chunks) {
    const last = merged[merged.length - 1];
    if (c.kind === 'equal' && last?.kind === 'equal') last.text += c.text;
    else merged.push(c);
  }
  return merged;
}

export function buildMergedText(chunks: DiffChunk[], decisions: Record<number, 'accept' | 'reject'>): string {
  return chunks.map((c, idx) => {
    if (c.kind === 'equal') return c.text;
    const d = decisions[idx] ?? 'accept';
    return d === 'accept' ? c.add : c.del;
  }).join('');
}
