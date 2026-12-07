import type { TransformRequest, TransformResult } from '../../features/writing/types.ts';
import { buildTransformPlan } from './promptBuilder.ts';

/**
 * Local deterministic transformer (foundation).
 * Preserves meaning and does not add new facts.
 * Style and tone are orthogonal; preserveOriginalTone locks emotional temperature.
 * A remote provider can be plugged in later behind the same prompt/plan interface.
 */
export async function transformText(request: TransformRequest): Promise<TransformResult> {
  const { text, controls } = request;
  const plan = buildTransformPlan(controls);
  const style = plan.style;
  const tone = plan.tone;
  let refined = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const notes: string[] = [];
  const intensity = controls.intensity;
  const isProofread = intensity === 'proofread';
  const isPolish = intensity === 'polish';
  const isRewrite = intensity === 'rewrite';
  const isReimagine = intensity === 'reimagine';
  const allowPhrasing = !isProofread;
  const allowStrongerEdits = isRewrite || isReimagine;
  const toneActive = !controls.preserveOriginalTone;

  notes.push(`Style: ${style.label} (${style.category}).`);
  notes.push(toneActive ? `Tone: ${tone.label}.` : 'Tone: Original tone preserved (locked).');
  notes.push(`Intensity: ${intensity}.`);
  notes.push(plan.compatibilityHint);

  // Proofread: spacing/punctuation/grammar-lite cleanup only.
  if (controls.fixSpacing || isProofread) {
    const before = refined;
    refined = refined
      .replace(/[ \t]+/g, ' ')
      .replace(/ \n/g, '\n')
      .replace(/\n /g, '\n')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/([,.!?;:])([A-Za-z0-9])/g, '$1 $2')
      .replace(/\(\s+/g, '(')
      .replace(/\s+\)/g, ')')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (before !== refined) notes.push('Fixed spacing and punctuation.');
  }

  if (isProofread) {
    notes.push('Proofread mode: applied strict cleanup only (no phrasing or tone changes).');
    notes.push('Deterministic local edit: no new facts or claims were added.');
    return { original: text, refined: refined.trim(), notes, createdAt: new Date().toISOString() };
  }

  const shouldTrimFillers =
    allowPhrasing && controls.removeFillers && (allowStrongerEdits || style.sentenceBias === 'tight' || controls.length === 'concise' || (toneActive && tone.value === 'direct'));

  if (shouldTrimFillers) {
    const before = refined;
    const replacements: Array<[RegExp, string]> = [
      [/\b(in order to)\b/gi, 'to'],
      [/\b(due to the fact that)\b/gi, 'because'],
      [/\b(at this point in time)\b/gi, 'now'],
      [/\b(in the event that)\b/gi, 'if'],
      [/\b(for the purpose of)\b/gi, 'for'],
      [/\b(with regard to|with regards to)\b/gi, 'about'],
      [/\b(a large number of)\b/gi, 'many'],
      [/\b(is able to)\b/gi, 'can'],
      [/\b(are able to)\b/gi, 'can'],
      [/\b(make a decision)\b/gi, 'decide'],
      [/\b(reach out)\b/gi, style.id === 'business' ? 'contact' : 'reach out'],
    ];
    replacements.forEach(([pattern, rep]) => {
      refined = refined.replace(pattern, rep);
    });

    if (controls.length === 'concise' || allowStrongerEdits || controls.sentenceStructure === 'short') {
      refined = refined.replace(/\b(very|really|basically|actually|just)\s+/gi, '');
      refined = refined.replace(/\b(kind of|sort of)\s+/gi, '');
    }
    if (before !== refined) notes.push('Removed common filler phrases.');
  }

  if (controls.adjustContractions && allowPhrasing) {
    const formalByStyle = style.contractionPolicy === 'expand' || style.id === 'academic' || style.id === 'technical';
    const formalByTone = toneActive && (tone.value === 'professional' || tone.value === 'serious' || tone.value === 'diplomatic');
    const casualByTone = toneActive && (tone.value === 'friendly' || tone.value === 'enthusiastic' || tone.value === 'humorous');
    const formal = (formalByStyle || formalByTone) && !casualByTone;
    const allowContractions = style.contractionPolicy === 'allow' && !formalByTone && tone.value !== 'serious';

    if (formal && !allowContractions) {
      const before = refined;
      refined = refined
        .replace(/\bcan't\b/g, 'cannot')
        .replace(/\bwon't\b/g, 'will not')
        .replace(/\bdon't\b/g, 'do not')
        .replace(/\bdoesn't\b/g, 'does not')
        .replace(/\bdidn't\b/g, 'did not')
        .replace(/\bit's\b/g, 'it is')
        .replace(/\bI'm\b/g, 'I am')
        .replace(/\bwe're\b/g, 'we are')
        .replace(/\bthey're\b/g, 'they are')
        .replace(/\byou're\b/g, 'you are')
        .replace(/\bthat's\b/g, 'that is');
      if (before !== refined) notes.push('Expanded contractions to match the selected style/tone.');
    } else {
      const before = refined;
      refined = refined
        .replace(/\bcannot\b/g, "can't")
        .replace(/\bwill not\b/g, "won't")
        .replace(/\bdo not\b/g, "don't")
        .replace(/\bdoes not\b/g, "doesn't")
        .replace(/\bdid not\b/g, "didn't")
        .replace(/\bit is\b/g, "it's")
        .replace(/\bI am\b/g, "I'm")
        .replace(/\bwe are\b/g, "we're")
        .replace(/\bthey are\b/g, "they're")
        .replace(/\byou are\b/g, "you're")
        .replace(/\bthat is\b/g, "that's");
      if (before !== refined) notes.push('Used contractions for a more natural voice.');
    }
  }

  // Vocabulary (safe substitutions)
  const wantsSimple =
    controls.vocabulary === 'elementary' ||
    (controls.vocabulary === 'standard' && style.vocabularyBias === 'plain') ||
    style.id === 'simple';
  if (allowPhrasing && wantsSimple) {
    const before = refined;
    refined = refined
      .replace(/\b(utilize|utilise)\b/gi, 'use')
      .replace(/\b(assistance)\b/gi, 'help')
      .replace(/\b(additional)\b/gi, 'extra')
      .replace(/\b(regarding)\b/gi, 'about')
      .replace(/\b(approximately)\b/gi, 'about')
      .replace(/\b(commence)\b/gi, 'start')
      .replace(/\b(numerous)\b/gi, 'many')
      .replace(/\b(endeavor)\b/gi, 'try')
      .replace(/\b(subsequently)\b/gi, 'later');
    if (before !== refined) notes.push('Used simpler, more accessible word choices where possible.');
  } else if (allowPhrasing && controls.vocabulary === 'advanced' && allowStrongerEdits) {
    const before = refined;
    refined = refined
      .replace(/\b(get)\b/gi, 'obtain')
      .replace(/\b(a lot of)\b/gi, 'many')
      .replace(/\b(show)\b/gi, 'demonstrate')
      .replace(/\b(help)\b/gi, style.id === 'academic' ? 'assistance' : 'help');
    if (before !== refined) notes.push('Applied more precise/sophisticated vocabulary in a few safe places.');
  }

  // Tone-specific safe adjustments (skipped when preserveOriginalTone is locked)
  if (toneActive && allowPhrasing) {
    if (tone.value === 'confident' || tone.value === 'direct' || style.id === 'journalistic') {
      const before = refined;
      refined = refined
        .replace(/\b(I think|I feel like|maybe|perhaps|pretty soon)\s*/gi, (match) => {
          if (/pretty soon/i.test(match)) return 'soon ';
          return '';
        })
        .replace(/\s{2,}/g, ' ');
      if (before !== refined) notes.push('Reduced hesitant wording for a clearer voice.');
    }

    if (tone.value === 'diplomatic') {
      const before = refined;
      refined = refined
        .replace(/\b(you must|you need to)\b/gi, 'it may help to')
        .replace(/\b(you should)\b/gi, 'you might consider')
        .replace(/\b(this is wrong)\b/gi, 'this may need adjustment');
      if (before !== refined) notes.push('Softened phrasing for a more diplomatic tone.');
    }

    if (tone.value === 'empathetic') {
      const before = refined;
      refined = refined.replace(/\b(you must)\b/gi, 'you might').replace(/\b(I don't care)\b/gi, 'I understand');
      if (before !== refined) notes.push('Adjusted phrasing to sound more understanding.');
    }

    if (tone.value === 'persuasive') {
      const before = refined;
      refined = refined.replace(/\b(you should)\b/gi, 'you can benefit from');
      if (before !== refined) notes.push('Adjusted phrasing to be more motivating (without adding claims).');
    }

    if (tone.value === 'serious') {
      const before = refined;
      refined = refined.replace(/!+/g, '.');
      if (before !== refined) notes.push('Reduced exclamation marks for a more serious tone.');
    }

    if (tone.value === 'enthusiastic') {
      notes.push('Enthusiastic tone selected: meaning preserved; local mode avoids adding hype or new claims.');
    }
    if (tone.value === 'humorous') {
      notes.push('Humorous tone selected: meaning preserved; local mode avoids inserting jokes that could change intent.');
    }
  } else if (controls.preserveOriginalTone) {
    notes.push('Emotional tone preserved as requested (structural cleanup only).');
  }

  if (allowPhrasing && style.id === 'business' && (allowStrongerEdits || isPolish)) {
    const before = refined;
    refined = refined.replace(/\bI wanted to reach out because\b/gi, 'I am reaching out because');
    if (before !== refined) notes.push('Adjusted phrasing for a professional, action-oriented tone.');
  }

  if (allowPhrasing && style.id === 'academic' && (allowStrongerEdits || isPolish)) {
    const before = refined;
    refined = refined.replace(/\bI wanted to reach out because\b/gi, 'I am writing because');
    if (before !== refined) notes.push('Adjusted phrasing for an academic/formal register.');
  }

  // Sentence structure / length handling (safe, deterministic)
  if (controls.sentenceStructure === 'short' && allowPhrasing) {
    const before = refined;
    refined = refined.replace(/\s*;\s*/g, '. ').replace(/\s{2,}/g, ' ').trim();
    if (before !== refined) notes.push('Favored shorter, punchier sentence breaks where safe.');
  }

  if (controls.length === 'concise' && allowPhrasing) {
    const before = refined;
    refined = refined
      .replace(/\b(It is important to note that|It should be noted that)\s*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (before !== refined) notes.push('Tightened wording for a more concise result (target ~25% shorter, without removing core facts).');
    else notes.push('Concise target set (~25% shorter). Local mode only trims safe filler; no core facts removed.');
  } else if (controls.length === 'expanded') {
    notes.push('Expanded target set (~25% longer). Local mode preserves meaning and will not add new facts; use a stronger provider for true expansion.');
  } else {
    // maintain
  }

  if (controls.sentenceStructure === 'complex') {
    notes.push('Complex sentence structure selected. Local mode avoids risky clause rewrites that could change meaning.');
  } else if (controls.sentenceStructure === 'balanced') {
    // no-op
  }

  if (isReimagine) {
    notes.push('Reimagine mode: applied the strongest safe local restyling while preserving original meaning.');
  } else if (isRewrite) {
    notes.push('Rewrite mode: applied stronger phrasing/structure cleanup while preserving meaning.');
  } else if (isPolish) {
    notes.push('Polish mode: applied light phrasing improvements.');
  }

  notes.push('Deterministic local edit: no new facts or claims were added.');

  return {
    original: text,
    refined: refined.trim(),
    notes,
    createdAt: new Date().toISOString(),
  };
}
