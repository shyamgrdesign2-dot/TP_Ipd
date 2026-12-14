// Template preference helpers. Digitize goes through writtenEntriesApi → Presco.

const prefKey = (doctorId, formKey) =>
  `ipdTabFormTemplate_${doctorId || "anon"}_${formKey}`;

export const getFormTemplatePref = (doctorId, formKey) => {
  try {
    return localStorage.getItem(prefKey(doctorId, formKey)) || null;
  } catch {
    return null;
  }
};

export const setFormTemplatePref = (doctorId, formKey, templateId) => {
  try {
    if (!templateId) localStorage.removeItem(prefKey(doctorId, formKey));
    else localStorage.setItem(prefKey(doctorId, formKey), templateId);
  } catch {
    /* ignore */
  }
};

export const isDigitizing = () => false;
