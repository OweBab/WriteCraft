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
  const strong = controls.intensity === 'strong';
  const light = controls.intensity === 'light';
  const toneActive = !controls.preserveOriginalTone;

  notes.push(`Style: ${style.label} (${style.category}).`);
  notes.push(toneActive ? `Tone: ${tone.label}.` : 'Tone: Original tone preserved (locked).');
  notes.push(plan.compatibilityHint);

  if (controls.fixSpacing) {
    refined = refined
      .replace(/[ \t]+/g, ' ')
      .replace(/ \n/g, '\n')
      .replace(/\n /g, '\n')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/([,.!?;:])([A-Za-z0-9])/g, '$1 $2')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const shouldTrimFillers =
    controls.removeFillers && (!light || style.sentenceBias === 'tight' || style.id === 'journalistic' || (toneActive && tone.value === 'direct'));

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

    if (controls.length !== 'keep' || strong || style.sentenceBias === 'tight' || (toneActive && tone.value === 'direct')) {
      refined = refined.replace(/\b(very|really|basically|actually|just)\s+/gi, '');
      refined = refined.replace(/\b(kind of|sort of)\s+/gi, '');
    }
    if (before !== refined) notes.push('Removed common filler phrases.');
  }

  if (controls.adjustContractions) {
    const formalByStyle = style.contractionPolicy === 'expand' || style.id === 'academic' || style.id === 'technical';
    const formalByTone = toneActive && (tone.value === 'professional' || tone.value === 'serious' || tone.value === 'diplomatic');
    const casualByTone = toneActive && (tone.value === 'friendly' || tone.value === 'enthusiastic' || tone.value === 'humorous');
    const formal = (formalByStyle || formalByTone) && !casualByTone;
    const allowContractions = style.contractionPolicy === 'allow' && !formalByTone && tone.value !== 'serious';

    if (formal && !allowContractions) {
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
      notes.push('Expanded contractions to match the selected style/tone.');
    } else {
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
      notes.push('Used contractions for a more natural voice.');
    }
  }

  // Vocabulary (safe substitutions)
  const wantsSimple =
    controls.vocabulary === 'simple' ||
    style.vocabularyBias === 'plain' ||
    (toneActive && (tone.value === 'friendly' || tone.value === 'empathetic'));
  if (wantsSimple) {
    const before = refined;
    refined = refined
      .replace(/\b(utilize|utilise)\b/gi, 'use')
      .replace(/\b(assistance)\b/gi, 'help')
      .replace(/\b(additional)\b/gi, 'extra')
      .replace(/\b(regarding)\b/gi, 'about')
      .replace(/\b(approximately)\b/gi, 'about')
      .replace(/\b(commence)\b/gi, 'start')
      .replace(/\b(numerous)\b/gi, 'many')
      .replace(/\b(endeavor)\b/gi, 'try');
    if (before !== refined) notes.push('Used simpler word choices where possible.');
  } else if ((controls.vocabulary === 'advanced' && strong) || (style.vocabularyBias === 'elevated' && controls.intensity !== 'light')) {
    const before = refined;
    refined = refined
      .replace(/\b(get)\b/gi, 'obtain')
      .replace(/\b(a lot of)\b/gi, 'many')
      .replace(/\b(show)\b/gi, 'demonstrate')
      .replace(/\b(help)\b/gi, style.id === 'academic' ? 'assistance' : 'help');
    if (before !== refined) notes.push('Applied more precise/formal vocabulary in a few safe places.');
  }

  // Tone-specific safe adjustments (skipped when preserveOriginalTone is locked)
  if (toneActive) {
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
      notes.push('Enthusiastic tone selected: kept meaning intact; local mode avoids adding hype or new claims.');
    }
    if (tone.value === 'humorous') {
      notes.push('Humorous tone selected: kept meaning intact; local mode avoids inserting jokes that could change intent.');
    }
  } else {
    notes.push('Emotional tone preserved as requested (structural cleanup only).');
  }

  if (style.id === 'business' && !light) {
    const before = refined;
    refined = refined.replace(/\bI wanted to reach out because\b/gi, 'I am reaching out because');
    if (before !== refined) notes.push('Adjusted phrasing for a professional, action-oriented tone.');
  }

  if (style.id === 'academic' && !light) {
    const before = refined;
    refined = refined.replace(/\bI wanted to reach out because\b/gi, 'I am writing because');
    if (before !== refined) notes.push('Adjusted phrasing for an academic/formal register.');
  }

  if (style.id === 'creative' && controls.intensity !== 'light') {
    notes.push('Creative style selected: kept your meaning while preserving room for expressive phrasing.');
  }

  if (controls.length === 'shorten' || (controls.sentenceStructure === 'shorter' && controls.length !== 'keep')) {
    const before = refined;
    refined = refined
      .replace(/\b(It is important to note that)\s*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (before !== refined) notes.push('Tightened wording without adding new content.');
  }

  if (controls.length === 'tighten') {
    refined = refined.replace(/\s{2,}/g, ' ').trim();
  }

  if (controls.sentenceStructure === 'varied' || style.sentenceBias === 'varied') {
    notes.push('Varied sentence rhythm requested (local mode avoids risky rewrites that could change meaning).');
  }

  notes.push('Deterministic local edit: no new facts or claims were added.');

  return {
    original: text,
    refined: refined.trim(),
    notes,
    createdAt: new Date().toISOString(),
  };
}
