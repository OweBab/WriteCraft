(() => {
  'use strict';

  const STORAGE_KEY = 'writecraft_v1';

  const el = {
    themeToggle: document.getElementById('themeToggle'),
    themeLabel: document.getElementById('themeLabel'),
    sampleBtn: document.getElementById('sampleBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    toneSelect: document.getElementById('toneSelect'),
    intentSelect: document.getElementById('intentSelect'),
    lengthSelect: document.getElementById('lengthSelect'),
    formalitySelect: document.getElementById('formalitySelect'),
    optFiller: document.getElementById('optFiller'),
    optSpacing: document.getElementById('optSpacing'),
    optContractions: document.getElementById('optContractions'),
    optPassive: document.getElementById('optPassive'),
    refineBtn: document.getElementById('refineBtn'),
    swapBtn: document.getElementById('swapBtn'),
    originalText: document.getElementById('originalText'),
    refinedText: document.getElementById('refinedText'),
    originalStats: document.getElementById('originalStats'),
    refinedStats: document.getElementById('refinedStats'),
    copyRefinedBtn: document.getElementById('copyRefinedBtn'),
    revertBtn: document.getElementById('revertBtn'),
    compareNote: document.getElementById('compareNote'),
    checksList: document.getElementById('checksList')
  };

  function loadState() {
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }

  const saved = loadState();
  const state = {
    theme: saved && saved.theme === 'light' ? 'light' : 'dark',
    lastRefined: ''
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        theme: state.theme,
        original: el.originalText.value,
        refined: el.refinedText.value,
        settings: {
          tone: el.toneSelect.value,
          intent: el.intentSelect.value,
          length: el.lengthSelect.value,
          formality: el.formalitySelect.value,
          filler: el.optFiller.checked,
          spacing: el.optSpacing.checked,
          contractions: el.optContractions.checked,
          passive: el.optPassive.checked
        }
      }));
    } catch (e) {}
  }

  function restore() {
    if (!saved) return;
    if (typeof saved.original === 'string') el.originalText.value = saved.original;
    if (typeof saved.refined === 'string') el.refinedText.value = saved.refined;
    const s = saved.settings || {};
    if (s.tone) el.toneSelect.value = s.tone;
    if (s.intent) el.intentSelect.value = s.intent;
    if (s.length) el.lengthSelect.value = s.length;
    if (s.formality) el.formalitySelect.value = s.formality;
    if (typeof s.filler === 'boolean') el.optFiller.checked = s.filler;
    if (typeof s.spacing === 'boolean') el.optSpacing.checked = s.spacing;
    if (typeof s.contractions === 'boolean') el.optContractions.checked = s.contractions;
    if (typeof s.passive === 'boolean') el.optPassive.checked = s.passive;
  }

  // ---------- Stats ----------
  function countWords(text) {
    const t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  }
  function countSentences(text) {
    const m = text.match(/[^.!?]+[.!?]+/g);
    return m ? m.length : (text.trim() ? 1 : 0);
  }
  function updateStats() {
    const ow = countWords(el.originalText.value);
    const rw = countWords(el.refinedText.value);
    el.originalStats.textContent = ow + ' word' + (ow === 1 ? '' : 's');
    el.refinedStats.textContent = rw + ' word' + (rw === 1 ? '' : 's');
    updateCompareNote();
  }

  function updateCompareNote() {
    const o = el.originalText.value;
    const r = el.refinedText.value;
    if (!o.trim() && !r.trim()) { el.compareNote.textContent = 'No changes yet.'; return; }
    if (!r.trim()) { el.compareNote.textContent = 'Original is ready. Click “Refine text” to generate a draft.'; return; }
    if (o === r) { el.compareNote.textContent = 'No differences (the text is unchanged).'; return; }
    const diff = countWords(r) - countWords(o);
    if (diff === 0) el.compareNote.textContent = 'Refined version updated (same word count).';
    else if (diff < 0) el.compareNote.textContent = 'Refined version is ' + Math.abs(diff) + ' word' + (Math.abs(diff) === 1 ? '' : 's') + ' shorter.';
    else el.compareNote.textContent = 'Refined version is ' + diff + ' word' + (diff === 1 ? '' : 's') + ' longer.';
  }

  // ---------- Engine (deterministic, no new facts) ----------
  function refineText(input) {
    let text = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const notes = [];
    const tone = el.toneSelect.value;
    const intent = el.intentSelect.value;
    const length = el.lengthSelect.value;
    const formality = resolveFormality(tone, el.formalitySelect.value);

    if (el.optSpacing.checked) {
      text = fixSpacing(text);
    }

    if (el.optFiller.checked) {
      const before = text;
      text = removeFillers(text, length);
      if (before !== text) notes.push({ label: 'Filler cleanup', text: 'Removed some common filler phrases.' });
    }

    if (el.optContractions.checked) {
      const before = text;
      text = applyContractions(text, formality);
      if (before !== text) notes.push({ label: 'Contractions', text: formality === 'more' ? 'Expanded contractions for a more formal tone.' : 'Used contractions for a more natural tone.' });
    }

    // Tone/intent light touches (safe substitutions only)
    const toneResult = applyToneHints(text, tone, intent);
    text = toneResult.text;
    if (toneResult.changed) notes.push({ label: 'Tone', text: 'Applied small wording adjustments for a ' + tone + ' tone.' });

    if (length === 'shorten' || length === 'tighten') {
      const beforeWords = countWords(text);
      text = tightenText(text, length);
      const afterWords = countWords(text);
      if (afterWords < beforeWords) notes.push({ label: 'Length', text: 'Tightened wording (' + beforeWords + ' → ' + afterWords + ' words) without adding new content.' });
    }

    if (el.optSpacing.checked) {
      text = fixSpacing(text);
    }

    // Checks/notes
    notes.push(...collectChecks(input, text));

    return { text: text.trim(), notes };
  }

  function resolveFormality(tone, setting) {
    if (setting === 'more') return 'more';
    if (setting === 'less') return 'less';
    if (tone === 'formal' || tone === 'academic' ) return 'more';
    if (tone === 'casual' || tone === 'friendly') return 'less';
    return 'neutral';
  }

  function fixSpacing(text) {
    return text
      .replace(/[ \t]+/g, ' ')
      .replace(/ \n/g, '\n')
      .replace(/\n /g, '\n')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/([,.!?;:])([A-Za-z0-9])/g, '$1 $2')
      .replace(/\(\s+/g, '(')
      .replace(/\s+\)/g, ')')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function removeFillers(text, length) {
    const replacements = [
      [/\b(in order to)\b/gi, 'to'],
      [/\b(due to the fact that)\b/gi, 'because'],
      [/\b(because of the fact that)\b/gi, 'because'],
      [/\b(at this point in time)\b/gi, 'now'],
      [/\b(at the present time)\b/gi, 'now'],
      [/\b(in the event that)\b/gi, 'if'],
      [/\b(for the purpose of)\b/gi, 'for'],
      [/\b(with regard to|with regards to)\b/gi, 'about'],
      [/\b(in regard to)\b/gi, 'about'],
      [/\b(a large number of)\b/gi, 'many'],
      [/\b(a majority of)\b/gi, 'most'],
      [/\b(is able to)\b/gi, 'can'],
      [/\b(are able to)\b/gi, 'can'],
      [/\b(was able to)\b/gi, 'could'],
      [/\b(were able to)\b/gi, 'could'],
      [/\b(make a decision)\b/gi, 'decide'],
      [/\b(take into consideration)\b/gi, 'consider']
    ];

    let out = text;
    replacements.forEach(([pattern, rep]) => { out = out.replace(pattern, rep); });

    // Softer fillers only when shortening
    if (length === 'shorten' || length === 'tighten') {
      const soft = [
        [/\b(very|really|quite|basically|actually|literally|just)\s+/gi, ''],
        [/\b(kind of|sort of)\s+/gi, '']
      ];
      soft.forEach(([pattern, rep]) => { out = out.replace(pattern, rep); });
    }

    return out;
  }

  function applyContractions(text, formality) {
    const expand = [
      [/\bcan't\b/g, 'cannot'], [/\bwon't\b/g, 'will not'], [/\bit's\b/g, 'it is'], [/\bI'm\b/g, 'I am'],
      [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bdidn't\b/g, 'did not'],
      [/\bisn't\b/g, 'is not'], [/\baren't\b/g, 'are not'], [/\bwasn't\b/g, 'was not'], [/\bweren't\b/g, 'were not'],
      [/\bshouldn't\b/g, 'should not'], [/\bcouldn't\b/g, 'could not'], [/\bwouldn't\b/g, 'would not'],
      [/\bI've\b/g, 'I have'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'], [/\byou're\b/g, 'you are'],
      [/\bthat's\b/g, 'that is'], [/\bthere's\b/g, 'there is']
    ];
    const contract = [
      [/\bcannot\b/g, 'can\'t'], [/\bwill not\b/g, 'won\'t'], [/\bit is\b/g, 'it\'s'], [/\bI am\b/g, 'I\'m'],
      [/\bdo not\b/g, 'don\'t'], [/\bdoes not\b/g, 'doesn\'t'], [/\bdid not\b/g, 'didn\'t'],
      [/\bis not\b/g, 'isn\'t'], [/\bare not\b/g, 'aren\'t'], [/\bwas not\b/g, 'wasn\'t'], [/\bwere not\b/g, 'weren\'t'],
      [/\bshould not\b/g, 'shouldn\'t'], [/\bcould not\b/g, 'couldn\'t'], [/\bwould not\b/g, 'wouldn\'t'],
      [/\bI have\b/g, 'I\'ve'], [/\bwe are\b/g, 'we\'re'], [/\bthey are\b/g, 'they\'re'], [/\byou are\b/g, 'you\'re'],
      [/\bthat is\b/g, 'that\'s'], [/\bthere is\b/g, 'there\'s']
    ];

    let out = text;
    const pairs = formality === 'more' ? expand : (formality === 'less' ? contract : []);
    pairs.forEach(([pattern, rep]) => { out = out.replace(pattern, rep); });
    return out;
  }

  function applyToneHints(text, tone, intent) {
    let out = text;
    let changed = false;

    const apply = (pairs) => {
      pairs.forEach(([pattern, rep]) => {
        const next = out.replace(pattern, rep);
        if (next !== out) { out = next; changed = true; }
      });
    };

    if (tone === 'formal' || intent === 'academic' || intent === 'professional') {
      apply([
        [/\b(get)\b/gi, 'obtain'],
        [/\b(got)\b/gi, 'received'],
        [/\b(a lot of)\b/gi, 'many'],
        [/\b(kids)\b/gi, 'children'],
        [/\b(buy)\b/gi, 'purchase'],
        [/\b(need to)\b/gi, 'need to'] // keep meaning; no-op placeholder avoided
      ]);
      // remove the no-op by rebuilding (kept simple)
      out = out.replace(/\bneed to\b/gi, 'need to');
    }

    if (tone === 'casual' || tone === 'friendly' || intent === 'message') {
      apply([
        [/\b(utilize|utilise)\b/gi, 'use'],
        [/\b(assistance)\b/gi, 'help'],
        [/\b(additional)\b/gi, 'extra'],
        [/\b(regarding)\b/gi, 'about'],
        [/\b(therefore)\b/gi, 'so']
      ]);
    }

    if (tone === 'confident') {
      apply([
        [/\b(I think|I feel like|maybe|perhaps)\b/gi, ''],
        [/\b(might be able to)\b/gi, 'can']
      ]);
      out = out.replace(/\s{2,}/g, ' ');
    }

    return { text: out, changed };
  }

  function tightenText(text, level) {
    // Safe tightening: remove duplicate spaces and trim repeated punctuation.
    let out = text
      .replace(/\s{2,}/g, ' ')
      .replace(/([!?]){2,}/g, '$1')
      .replace(/\s+\n/g, '\n');

    if (level === 'shorten') {
      // Remove parenthetical asides only when they are long? Too risky.
      // Instead, collapse redundant "that" in common patterns.
      out = out.replace(/\b(I think that|I believe that)\b/gi, 'I think');
      out = out.replace(/\b(It is important to note that)\b/gi, '');
      out = out.replace(/\s{2,}/g, ' ').trim();
    }

    return out;
  }

  function collectChecks(original, refined) {
    const notes = [];
    const text = refined || original;
    const sentences = text.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 0);

    const longSentences = sentences.filter(s => countWords(s) > 28);
    if (longSentences.length > 0) {
      notes.push({ label: 'Long sentences', text: longSentences.length + ' sentence' + (longSentences.length === 1 ? '' : 's') + ' may be long (over 28 words). Consider splitting for clarity.' });
    }

    if (el.optPassive.checked) {
      const passive = text.match(/\b(am|is|are|was|were|be|been|being)\s+\w+ed\b/gi) || [];
      if (passive.length > 0) {
        notes.push({ label: 'Passive voice', text: 'Found ' + passive.length + ' possible passive-voice phrase' + (passive.length === 1 ? '' : 's') + '. Check if an active subject would be clearer.' });
      }
    }

    const repeated = findRepeatedWords(text);
    if (repeated.length > 0) {
      notes.push({ label: 'Repeated starts', text: 'Some sentences start the same way: ' + repeated.slice(0, 3).join(', ') + '.' });
    }

    if (notes.length === 0) {
      notes.push({ label: 'Looks good', text: 'No obvious issues flagged by the basic checks.' });
    }

    notes.unshift({ label: 'Meaning', text: 'This tool only applies deterministic edits. It does not add new facts or claims.' });

    return notes;
  }

  function findRepeatedWords(text) {
    const sentences = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
    const starts = {};
    sentences.forEach(s => {
      const first = s.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
      if (!first) return;
      starts[first] = (starts[first] || 0) + 1;
    });
    return Object.keys(starts).filter(k => starts[k] >= 3);
  }

  // ---------- Actions ----------
  function runRefine() {
    const original = el.originalText.value;
    if (!original.trim()) {
      el.compareNote.textContent = 'Add some text on the left first.';
      renderNotes([{ label: 'Nothing to refine', text: 'Paste or type your draft in the Original panel.' }]);
      return;
    }
    const result = refineText(original);
    state.lastRefined = result.text;
    el.refinedText.value = result.text;
    updateStats();
    renderNotes(result.notes);
    saveState();
  }

  function renderNotes(notes) {
    el.checksList.innerHTML = notes.map(n =>
      '<div class="check-item"><strong>' + escapeHtml(n.label) + ':</strong> ' + escapeHtml(n.text) + '</div>'
    ).join('');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copyRefined() {
    const text = el.refinedText.value;
    if (!text) return;
    const onSuccess = () => {
      el.copyRefinedBtn.textContent = 'Copied!';
      setTimeout(() => { el.copyRefinedBtn.textContent = 'Copy'; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, onSuccess) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly',''); ta.style.position='absolute'; ta.style.left='-9999px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); onSuccess(); } catch (e) {}
    document.body.removeChild(ta);
  }

  function revertRefined() {
    if (!state.lastRefined && !el.refinedText.value) return;
    el.refinedText.value = state.lastRefined;
    updateStats();
    saveState();
  }

  function swapRefinedToOriginal() {
    const refined = el.refinedText.value.trim();
    if (!refined) return;
    if (!window.confirm('Replace the original text with the refined version?')) return;
    el.originalText.value = el.refinedText.value;
    updateStats();
    saveState();
  }

  function loadSample() {
    el.originalText.value = "I am writing to let you know that due to the fact that we were very busy this week, we were not able to finish the report on time. Basically, I think that we need to make a decision about the next steps. In order to move forward, we should take into consideration the feedback from the team and also make sure that everyone is on the same page.";
    updateStats();
    runRefine();
  }

  function clearAll() {
    if (!window.confirm('Clear both panels?')) return;
    el.originalText.value = '';
    el.refinedText.value = '';
    state.lastRefined = '';
    el.checksList.innerHTML = '<p class="muted-note">Run a refinement to see notes.</p>';
    updateStats();
    saveState();
  }

  // ---------- Theme ----------
  function renderTheme() {
    document.body.classList.toggle('theme-light', state.theme === 'light');
    const isLight = state.theme === 'light';
    el.themeToggle.setAttribute('aria-pressed', String(isLight));
    el.themeLabel.textContent = isLight ? 'Dark mode' : 'Light mode';
  }

  function bindEvents() {
    el.themeToggle.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      renderTheme();
      saveState();
    });
    el.refineBtn.addEventListener('click', runRefine);
    el.copyRefinedBtn.addEventListener('click', copyRefined);
    el.revertBtn.addEventListener('click', revertRefined);
    el.swapBtn.addEventListener('click', swapRefinedToOriginal);
    el.sampleBtn.addEventListener('click', loadSample);
    el.clearAllBtn.addEventListener('click', clearAll);

    el.originalText.addEventListener('input', () => { updateStats(); saveState(); });
    el.refinedText.addEventListener('input', () => { updateStats(); saveState(); });

    [el.toneSelect, el.intentSelect, el.lengthSelect, el.formalitySelect, el.optFiller, el.optSpacing, el.optContractions, el.optPassive].forEach(ctrl => {
      ctrl.addEventListener('change', saveState);
    });
  }

  function init() {
    restore();
    renderTheme();
    bindEvents();
    updateStats();
    if (el.refinedText.value.trim()) {
      state.lastRefined = el.refinedText.value;
    }
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
