// Ported from the Rx pad quick-dictator (codex/rx-pad-ux-prod): live browser dictation into a field.
// Own only the dictated range. Revisions replace it rather than appending,
// and a user edit/remounted field makes the final result fall back to the card.
export function createDictationRange(cursor) {
  const element = cursor?.element;
  if (!element) return null;
  const native = element.matches('input, textarea');
  const editable = element.isContentEditable || element.getAttribute('contenteditable') === 'true';
  if (!native && !editable) return null;
  const original = native ? element.value : element.innerHTML;
  let expected = original;
  let changed = false;
  let conflicted = false;
  const start = Math.max(0, Math.min(cursor.selectionStart ?? original.length, original.length));
  const end = Math.max(start, Math.min(cursor.selectionEnd ?? start, original.length));
  let range = null;
  let originalFragment = null;
  if (!native) {
    range = cursor.range?.cloneRange() || document.createRange();
    if (!cursor.range) { range.selectNodeContents(element); range.collapse(false); }
    originalFragment = range.cloneContents();
  }
  const available = () => {
    if (conflicted || !element.isConnected || element.disabled || element.readOnly) return false;
    if ((native ? element.value : element.innerHTML) !== expected) { conflicted = true; return false; }
    return true;
  };
  const emit = () => element.dispatchEvent(new Event('input', { bubbles: true }));
  const write = text => {
    if (!available()) return false;
    if (native) {
      // IPD: optional separator (e.g. a space) before the dictated text.
      const next = original.slice(0, start) + (cursor.prefix || '') + text + original.slice(end);
      if (element.hasAttribute('maxlength') && element.maxLength >= 0 && next.length > element.maxLength) return false;
      const proto = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, next);
      expected = next;
      changed = true;
      emit();
      // Never steal focus back from another field during finalization.
      const caret = start + (cursor.prefix || '').length + text.length;
      if (document.activeElement === element) element.setSelectionRange(caret, caret);
      return element.isConnected && element.value === expected;
    }
    if (!element.contains(range.commonAncestorContainer)) { conflicted = true; return false; }
    range.deleteContents();
    const node = document.createTextNode(text);
    range.insertNode(node);
    range.selectNode(node);
    expected = element.innerHTML;
    changed = true;
    if (document.activeElement === element) {
      const caret = range.cloneRange(); caret.collapse(false);
      const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(caret);
    }
    emit();
    return element.innerHTML === expected;
  };
  const rollback = () => {
    if (!changed || !available()) return;
    if (native) {
      const proto = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, original);
      expected = original;
      emit();
      if (document.activeElement === element) element.setSelectionRange(start, end);
    } else if (element.contains(range.commonAncestorContainer)) {
      range.deleteContents(); range.insertNode(originalFragment.cloneNode(true));
      expected = element.innerHTML;
      emit();
    }
    changed = false;
  };
  return { write, rollback, isCurrent: available };
}

export function createLiveDictation(cursor, { onUnavailable = () => {}, Recognition = window.SpeechRecognition || window.webkitSpeechRecognition } = {}) {
  const target = createDictationRange(cursor);
  let recognition;
  let running = false;
  let cancelled = false;
  let stopped = false;
  let prefix = '';
  let text = '';
  let writtenText = '';
  let restarts = 0;
  let warned = false;
  let restartTimer;
  const unavailable = () => { if (!warned) { warned = true; onUnavailable(); } };
  const stop = () => {
    stopped = true;
    running = false;
    clearTimeout(restartTimer);
    if (recognition) {
      recognition.onresult = null; recognition.onend = null; recognition.onerror = null;
      try { recognition.abort(); } catch (_) { /* Already ended. */ }
    }
  };
  const start = () => {
    if (stopped || !target) return;
    if (!Recognition) { unavailable(); return; }
    try {
      recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';
      running = true;
      recognition.onresult = event => {
        if (!running || stopped) return;
        const segment = Array.from(event.results).map(result => result[0]?.transcript || '').join(' ').trim();
        text = [prefix, segment].filter(Boolean).join(' ');
        if (text && target.write(text)) writtenText = text;
      };
      recognition.onerror = event => {
        if (!running || stopped || ['aborted', 'no-speech'].includes(event.error)) return;
        stop(); unavailable();
      };
      recognition.onend = () => {
        if (!running || stopped) return;
        if (++restarts > 2) { stop(); unavailable(); return; }
        prefix = text;
        restartTimer = setTimeout(() => {
          if (!running || stopped) return;
          try { recognition.start(); } catch (_) { stop(); unavailable(); }
        }, 200);
      };
      recognition.start();
    } catch (_) { stop(); unavailable(); }
  };
  return {
    start, stop,
    cancel: () => { cancelled = true; stop(); target?.rollback(); },
    commit: finalText => { stop(); return !cancelled && !!target?.write(finalText); },
    getText: () => !cancelled && target?.isCurrent() ? writtenText : '',
  };
}
