import { compileTransformPrompt } from '../src/services/promptCompiler.js';
import { validateOutput } from '../src/services/guardrails.js';
import { transformWithProvider } from '../src/services/aiProvider.js';

const passages = [
  { name: 'business', text: 'I wanted to reach out because I think we should maybe make some changes to the plan pretty soon. It is important to note that the team is kind of behind.' },
  { name: 'technical', text: 'The API returns a 429 status when clients exceed 60 requests per minute. If the retry count is over 3, the job fails and logs an error.' },
  { name: 'academic', text: 'The results show a 12% increase in accuracy. However, the sample size was small and we cannot make broad claims.' },
  { name: 'casual', text: "Hey! I'm just checking in to see if you're free tomorrow. Maybe we can meet at 3 pm?" },
];

const matrices = [
  { style: 'business', tone: 'confident', intensity: 'rewrite', length: 'concise', vocabulary: 'standard', sentenceStructure: 'short' },
  { style: 'academic', tone: 'neutral', intensity: 'proofread', length: 'maintain', vocabulary: 'advanced', sentenceStructure: 'balanced' },
  { style: 'technical', tone: 'direct', intensity: 'polish', length: 'maintain', vocabulary: 'advanced', sentenceStructure: 'short' },
  { style: 'casual', tone: 'friendly', intensity: 'reimagine', length: 'expanded', vocabulary: 'elementary', sentenceStructure: 'balanced' },
  { style: 'academic', tone: 'humorous', intensity: 'reimagine', length: 'concise', vocabulary: 'standard', sentenceStructure: 'complex' }, // edge case
];

function score({ source, refined, controls }) {
  const checks = [];
  const hasPreamble = /^(here is|rewritten text|sure[,!])/i.test(refined.trim());
  checks.push({ name: 'no_preamble', pass: !hasPreamble, hard: true });
  const sourceNums = (source.match(/\b\d[\d,]*(?:\.\d+)?%?\b/g) || []);
  const missingNums = sourceNums.filter((n) => !refined.includes(n));
  checks.push({ name: 'numbers_preserved', pass: missingNums.length === 0, detail: missingNums.join(','), hard: true });
  const validation = validateOutput({ source, refined, controls });
  // In local deterministic mode, length-target warnings are informational (no LLM to truly expand/compress).
  const hardWarnings = validation.warnings.filter((w) => !w.startsWith('Length check:'));
  checks.push({ name: 'no_semantic_drift_flag', pass: !validation.semanticDrift.flagged, hard: true });
  checks.push({ name: 'no_hard_validation_warnings', pass: hardWarnings.length === 0, detail: hardWarnings.join(' | '), hard: true });
  const soft = validation.warnings.filter((w) => w.startsWith('Length check:'));
  if (soft.length) checks.push({ name: 'length_target_note', pass: true, detail: soft.join(' | '), hard: false });
  return { checks, pass: checks.filter((c) => c.hard).every((c) => c.pass) };
}

let failures = 0;
for (const p of passages) {
  for (const controls of matrices) {
    const compiled = compileTransformPrompt({ text: p.text, controls });
    const out = await transformWithProvider({ text: p.text, controls });
    const s = score({ source: p.text, refined: out.refined, controls });
    const status = s.pass ? 'PASS' : 'FAIL';
    if (!s.pass) failures++;
    console.log(`${status}\t${p.name}\t${controls.style}/${controls.tone}/${controls.intensity}/${controls.length}`);
    for (const c of s.checks.filter((x) => !x.pass)) console.log(`  - ${c.name}${c.detail ? `: ${c.detail}` : ''}`);
    // sanity: compiled prompt contains fidelity rules
    if (!compiled.systemPrompt.includes('NEVER invent facts')) { failures++; console.log('  - missing fidelity rule'); }
  }
}

console.log(`\n${failures === 0 ? 'ALL PASS' : `FAILURES: ${failures}`}`);
process.exit(failures === 0 ? 0 : 1);
