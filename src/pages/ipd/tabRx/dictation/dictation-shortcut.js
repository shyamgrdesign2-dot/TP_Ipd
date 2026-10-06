// Ported from the Rx pad quick-dictator (codex/rx-pad-ux-prod): hold-Ctrl shortcut.

export const getHoldDictationLabel = () => 'Ctrl';

// Shared by the shortcut, field affordance and original coach mark.
export function isDictationField(element) {
  if (!element?.matches || !element.isConnected) return false;
  if (element.closest('[data-quickdict-no-shimmer], [data-quickdict-no-coach], [data-quickdict-disabled], [data-voice-view-control], .qd-host, [data-voice-scope="recorder"]')) return false;
  if (element.matches(':disabled, [readonly], [aria-disabled="true"], [aria-readonly="true"]') || element.closest('[inert], [aria-disabled="true"]')) return false;
  // Custom clinical modules accept free text even when they offer suggestions.
  // Keep the ordinary RxPad search exclusions and all edit/voice locks intact.
  const customModule = element.closest('[data-quickdict-custom-field], [data-voice-rx-dictation-target^="custom-module-"]');
  if (customModule && (element.matches('textarea, input:not([type]), input[type="text"], input[type="search"]') || element.isContentEditable)) return true;
  if (element.closest('[role="combobox"], .ant-select, .ant-picker, .ant-mentions, .ant-input-number') || element.hasAttribute('list')) return false;
  if (element.hasAttribute('aria-autocomplete') && element.getAttribute('aria-autocomplete') !== 'none') return false;
  if (element.hasAttribute('aria-haspopup') && element.getAttribute('aria-haspopup') !== 'false') return false;
  if (element.matches('input')) {
    if (!['text', ''].includes((element.getAttribute('type') || 'text').toLowerCase())) return false;
    if (['numeric', 'decimal', 'tel', 'email', 'url', 'search'].includes(element.getAttribute('inputmode'))) return false;
    // Legacy search widgets do not all expose combobox semantics.
    if (/search/i.test([element.placeholder, element.getAttribute('aria-label'), element.name].filter(Boolean).join(' '))) return false;
    return true;
  }
  return element.matches('textarea') || element.isContentEditable;
}

export const DICTATION_HOLD_DELAY_MS = 400;

// Own only app dictation. Native OS keys and ordinary modifier chords pass through.
// Listeners live outside the field affordance because that unmounts on recording.
export function installDictationShortcut({ getStatus, canStart, prepare, start, submit, cancel }, target = window) {
  const doc = target.document;
  let hold = null;
  let timer = null;
  let sessionField = null;
  const clearHold = () => {
    clearTimeout(timer);
    timer = null;
    hold = null;
  };
  const finish = (discard = false) => {
    clearHold();
    if (!sessionField) return;
    sessionField = null;
    const status = getStatus();
    // Invalidates permission requests too: a late stream must never start recording.
    if (['armed', 'starting'].includes(status) || (discard && status === 'recording')) cancel();
    else if (status === 'recording') submit();
  };
  const validOrigin = field => isDictationField(field) || (field?.isConnected
    && !field.closest('input, textarea, select, button, a, [contenteditable], [role="combobox"], [role="dialog"], [data-voice-view-control]'));
  const eligible = field => getStatus() === 'idle' && canStart() && validOrigin(field);
  const arm = (field, code) => {
    if (hold || !eligible(field)) return false;
    hold = { field, code };
    sessionField = field;
    prepare(field);
    timer = setTimeout(() => {
      timer = null;
      if (!hold || !canStart() || !validOrigin(field)
        || doc.activeElement !== field || getStatus() !== 'armed') { finish(true); return; }
      start('hold_key', field);
    }, DICTATION_HOLD_DELAY_MS);
    return true;
  };
  const onKey = event => {
    if (event.defaultPrevented || event.isComposing) return;
    const status = getStatus();
    if (event.key === 'Escape' && (hold || sessionField || ['armed', 'starting', 'recording'].includes(status))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (sessionField) finish(true);
      else { clearHold(); if (['armed', 'starting', 'recording'].includes(status)) cancel(); }
      return;
    }
    if ((event.code === 'ControlLeft' || event.code === 'ControlRight') && !event.altKey && !event.metaKey && !event.shiftKey) {
      if (!hold && !event.repeat) arm(doc.activeElement, event.code);
      // Do not suppress the native modifier: Control-click and other chords must work.
      return;
    }
    // Control+letter/arrow remains a native shortcut, never a dictation chord.
    if (hold) { finish(); return; }
    if (event.key === 'Enter' && status === 'recording' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      if (event.target?.closest?.('button, select, [role="menu"]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (sessionField) finish(); else submit();
    }
  };
  const onKeyUp = event => {
    if (hold && event.code === hold.code) {
      finish();
    }
  };
  const onFocusOut = event => {
    if (event.target !== (sessionField || hold?.field)) return;
    if (event.relatedTarget?.closest?.('.qd-host, .qd-field-info')) return;
    finish();
  };
  const onFocusIn = event => {
    if (sessionField && event.target !== sessionField && !event.target?.closest?.('.qd-host, .qd-field-info')) finish();
  };
  const onBlur = event => { if (event.target === target) finish(); };
  const onComposition = () => finish(true);
  const onPointer = () => { if (hold || sessionField) finish(); };
  const onVisibility = () => { if (doc.hidden) finish(); };
  const onState = event => { if (event.detail?.status === 'idle') { sessionField = null; clearHold(); } };
  const bindings = [
    [target, 'keydown', onKey], [target, 'keyup', onKeyUp],
    [target, 'tp-quickdict-state', onState], [target, 'blur', onBlur],
    [doc, 'pointerdown', onPointer], [doc, 'contextmenu', onPointer], [doc, 'compositionstart', onComposition], [doc, 'focusout', onFocusOut], [doc, 'focusin', onFocusIn], [doc, 'visibilitychange', onVisibility],
  ];
  bindings.forEach(([node, name, listener]) => node.addEventListener(name, listener, true));
  return () => {
    bindings.forEach(([node, name, listener]) => node.removeEventListener(name, listener, true));
    finish(true);
  };
}

// Keep the original placeholder and input value intact. The field affordance
// draws the shortcut immediately in the same text position.
export function installDictationPlaceholder(element, { touch = false, hintText, onChange = () => {} } = {}) {
  const originalFlag = element.getAttribute('data-qd-placeholder-active');
  const hide = event => {
    if (event?.type === 'blur' && event.relatedTarget?.closest?.('.qd-field-info, .qd-field-tooltip')) return;
    element.removeAttribute('data-qd-placeholder-active');
    onChange(null);
  };
  const update = () => {
    hide();
    if (document.activeElement !== element || (element.isContentEditable ? element.textContent.trim() : element.value)) return;
    element.setAttribute('data-qd-placeholder-active', 'true');
    const hint = { text: hintText || (touch ? 'Use a keyboard to hold and dictate' : `Hold ${getHoldDictationLabel()} key to speak`), hint: true };
    onChange(hint);
  };
  update();
  element.addEventListener('input', update);
  element.addEventListener('focus', update);
  element.addEventListener('blur', hide);
  return () => {
    hide();
    if (originalFlag !== null) element.setAttribute('data-qd-placeholder-active', originalFlag);
    element.removeEventListener('input', update);
    element.removeEventListener('focus', update);
    element.removeEventListener('blur', hide);
  };
}

export const DICTATION_TIP_PREFERENCE = 'tp-plain-dictation-hide-tip-v1';
export function isDictationTipDismissed() {
  try { return window.localStorage.getItem(DICTATION_TIP_PREFERENCE) === 'true'; }
  catch (_) { return false; }
}
export function dismissDictationTip() {
  try { window.localStorage.setItem(DICTATION_TIP_PREFERENCE, 'true'); }
  catch (_) { /* The current session can still dismiss the tip. */ }
}
