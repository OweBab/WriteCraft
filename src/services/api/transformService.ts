import type { TransformRequest, TransformResult } from '../../features/writing/types.ts';

/**
 * Local deterministic transformer (foundation).
 * Preserves meaning and does not add new facts.
 * A remote provider can be plugged in later behind the same interface.
 */
export async function transformText(request: TransformRequest): Promise<TransformResult> {
  const { text, controls } = request;
  let refined = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const notes: string[] = [];
  const strong = controls.intensity === 'strong';
  const light = controls.intensity === 'light';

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

  if (controls.removeFillers && !light) {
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
    ];
    replacements.forEach(([pattern, rep]) => { refined = refined.replace(pattern, rep); });

    if (controls.length !== 'keep' || strong) {
      refined = refined.replace(/\b(very|really|basically|actually|just)\s+/gi, '');
      refined = refined.replace(/\b(kind of|sort of)\s+/gi, '');
    }
    if (before !== refined) notes.push('Removed common filler phrases.');
  }

  if (controls.adjustContractions) {
    const formal = controls.style === 'academic' || controls.style === 'professional' || controls.tone === 'formal';
    if (formal) {
      refined = refined
        .replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not')
        .replace(/\bdon't\b/g, 'do not').replace(/\bdoesn't\b/g, 'does not')
        .replace(/\bit's\b/g, 'it is').replace(/\bI'm\b/g, 'I am')
        .replace(/\bwe're\b/g, 'we are').replace(/\bthey're\b/g, 'they are').replace(/\byou're\b/g, 'you are');
      notes.push('Expanded contractions for a more formal tone.');
    } else {
      refined = refined
        .replace(/\bcannot\b/g, "can't").replace(/\bwill not\b/g, "won't")
        .replace(/\bdo not\b/g, "don't").replace(/\bdoes not\b/g, "doesn't")
        .replace(/\bit is\b/g, "it's").replace(/\bI am\b/g, "I'm")
        .replace(/\bwe are\b/g, "we're").replace(/\bthey are\b/g, "they're").replace(/\byou are\b/g, "you're");
      notes.push('Used contractions for a more natural tone.');
    }
  }

  // Vocabulary (safe substitutions)
  if (controls.vocabulary === 'simple' || controls.tone === 'casual' || controls.tone === 'friendly') {
    const before = refined;
    refined = refined
      .replace(/\b(utilize|utilise)\b/gi, 'use')
      .replace(/\b(assistance)\b/gi, 'help')
      .replace(/\b(additional)\b/gi, 'extra')
      .replace(/\b(regarding)\b/gi, 'about')
      .replace(/\b(approximately)\b/gi, 'about')
      .replace(/\b(commence)\b/gi, 'start');
    if (before !== refined) notes.push('Used simpler word choices where possible.');
  } else if (controls.vocabulary === 'advanced' && strong) {
    const before = refined;
    refined = refined
      .replace(/\b(get)\b/gi, 'obtain')
      .replace(/\b(a lot of)\b/gi, 'many')
      .replace(/\b(show)\b/gi, 'demonstrate');
    if (before !== refined) notes.push('Applied more formal vocabulary in a few places.');
  }

  if (controls.tone === 'confident') {
    const before = refined;
    refined = refined.replace(/\b(I think|I feel like|maybe|perhaps)\s*/gi, '').replace(/\s{2,}/g, ' ');
    if (before !== refined) notes.push('Removed tentative wording for a more confident tone.');
  }

  if (controls.length === 'shorten' || (controls.sentenceStructure === 'shorter' && controls.length !== 'keep')) {
    const before = refined;
    refined = refined.replace(/\b(It is important to note that)\s*/gi, '').replace(/\s{2,}/g, ' ').trim();
    if (before !== refined) notes.push('Tightened wording without adding new content.');
  }

  if (controls.length === 'tighten') {
    refined = refined.replace(/\s{2,}/g, ' ').trim();
  }

  // Sentence structure hint only (no risky rewriting)
  if (controls.sentenceStructure === 'varied') {
    notes.push('Sentence structure set to “Varied” (manual review recommended; local mode avoids risky rewrites).');
  }

  notes.unshift('Deterministic local edit: no new facts or claims were added.');

  return {
    original: text,
    refined: refined.trim(),
    notes,
    createdAt: new Date().toISOString(),
  };
}
