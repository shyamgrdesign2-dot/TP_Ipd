/**
 * Map Presco digitize `values` ({ root, vitals, … }) into a Progress Notes typed body.
 * Matches IPD-WRITE-FORM-FLOW.md / toTypedBody convention:
 *   mapsTo "root" → top-level fields
 *   any other category → nested object of the same name
 * Rich-text fields must be Slate-like blocks, not raw strings (Pm-IPD 400 otherwise).
 */

const RICH_TEXT_KEYS = new Set([
  "chiefComplaint",
  "findings",
  "additionalRemarks",
]);

/** One paragraph block per non-empty line (plain string → rich text). */
export const stringToRichText = (value) => {
  if (Array.isArray(value)) return value;
  if (value == null || value === "") return [];
  const text = String(value);
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const parts = lines.length ? lines : [text];
  return parts.map((line) => ({
    type: "paragraph",
    children: [{ text: line }],
  }));
};

const mapField = (key, value) => {
  if (RICH_TEXT_KEYS.has(key)) return stringToRichText(value);
  return value == null ? value : value;
};

/**
 * @param {string} formKey
 * @param {object} values - digitize.values (category → fields)
 * @param {object} [extra] - smartIpdFiles, ocrData, reviewedData, date/time overrides, …
 */
export const toTypedBody = (formKey, values, extra = {}) => {
  const src = values && typeof values === "object" ? values : {};
  const body = { ...extra };

  if (formKey === "progress") {
    const root = src.root && typeof src.root === "object" ? src.root : {};
    const vitals = src.vitals && typeof src.vitals === "object" ? src.vitals : {};

    Object.entries(root).forEach(([key, val]) => {
      body[key] = mapField(key, val);
    });

    // Always send vitals object (strings as returned by Presco).
    body.vitals = {
      ...(typeof body.vitals === "object" && body.vitals ? body.vitals : {}),
      ...Object.fromEntries(
        Object.entries(vitals).map(([k, v]) => [k, v == null ? "" : String(v)])
      ),
    };

    // Ensure rich-text keys exist as arrays even when empty.
    RICH_TEXT_KEYS.forEach((key) => {
      if (body[key] === undefined) body[key] = [];
      else if (typeof body[key] === "string") body[key] = stringToRichText(body[key]);
    });

    if (!body.examination || typeof body.examination !== "object") {
      body.examination = body.examination || {};
    }

    return body;
  }

  // Generic fallback for other formKeys until their mappers land.
  // Form Studio section ids arrive as "physicalExamination__vitals". Nest those
  // so the assessment PDF reads physicalExamination.vitals instead of a flat key.
  Object.entries(src).forEach(([category, fields]) => {
    if (fields == null || typeof fields !== "object") return;
    if (category.includes("__")) {
      const splitAt = category.indexOf("__");
      const parent = category.slice(0, splitAt);
      const child = category.slice(splitAt + 2);
      if (!parent || !child) return;
      const existing = body[parent];
      const parentObj =
        existing && typeof existing === "object" && !Array.isArray(existing)
          ? { ...existing }
          : {};
      parentObj[child] = fields;
      body[parent] = parentObj;
      return;
    }
    if (category === "root") {
      if (!Array.isArray(fields)) Object.assign(body, fields);
      return;
    }
    const existing = body[category];
    body[category] =
      existing &&
      typeof existing === "object" &&
      !Array.isArray(existing) &&
      !Array.isArray(fields)
        ? { ...existing, ...fields }
        : fields;
  });

  if (formKey === "assessment") {
    const info = body.basicInfo;
    if (info && typeof info === "object" && !Array.isArray(info)) {
      if (!info.topInformant && info.informant) {
        body.basicInfo = { ...info, topInformant: info.informant };
      }
    }
  }
  return body;
};

/** Flatten reviewed form state (same shape as digitize values) for reviewedData. */
export const valuesFromReviewForm = (formState = {}) => {
  const { vitals, ...rootFields } = formState;
  return {
    root: { ...rootFields },
    vitals: vitals && typeof vitals === "object" ? { ...vitals } : {},
  };
};
