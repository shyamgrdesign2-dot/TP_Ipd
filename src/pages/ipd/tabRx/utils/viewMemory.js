// Remembers which view a switch was on (Written / Digital, Smart / Written
// Summary, ...) for the browser session, so leaving to write or review and coming
// back lands on the same view instead of the default.
const PREFIX = "ipdTabRxView:";

export const readView = (key, allowed = null) => {
  if (!key) return null;
  try {
    const v = sessionStorage.getItem(PREFIX + key);
    if (!v) return null;
    return !allowed || allowed.includes(v) ? v : null;
  } catch (e) {
    return null;
  }
};

export const writeView = (key, value) => {
  if (!key) return;
  try {
    if (value) sessionStorage.setItem(PREFIX + key, value);
  } catch (e) {
    // A convenience; ignore storage failures.
  }
};
