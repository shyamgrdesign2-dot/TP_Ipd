// Which forms each letterhead / template belongs to (prototype, local). In the
// product the hospital admin sets this up in Form Studio when a template is
// uploaded; here the doctor's own templates are tagged per form on this device.
//
// { [templateId]: formKey[] }
const KEY = "ipdTabRxTemplateForms";

const read = () => {
  try {
    const map = JSON.parse(localStorage.getItem(KEY) || "{}");
    return map && typeof map === "object" ? map : {};
  } catch (e) {
    return {};
  }
};

const write = (map) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch (e) {
    // Tagging is a convenience; ignore storage failures.
  }
};

export const isTemplateInForm = (templateId, formKey) => (read()[templateId] || []).includes(formKey);

export const addTemplateToForm = (templateId, formKey) => {
  if (!templateId || templateId === "blank" || templateId === "standard") return;
  const map = read();
  const list = map[templateId] || [];
  if (!list.includes(formKey)) {
    map[templateId] = [...list, formKey];
    write(map);
  }
};

export const removeTemplateFromForm = (templateId, formKey) => {
  const map = read();
  map[templateId] = (map[templateId] || []).filter((f) => f !== formKey);
  write(map);
};
