import React from "react";

// Read-only render of the AI digitization response. The response shape differs per
// schemaKey (ASSESSMENTS, CONSULTANT_NOTES, ...), so this walks it generically:
// objects become titled sections, flat objects become "Key: value | Key: value"
// rows (like the existing IPD vitals line), arrays become bullet lists.

const SKIP_KEYS = new Set([
  "_id",
  "id",
  "grounding",
  "groundingData",
  "structuralMedicationData",
  "tmmhst_id",
  "confidence",
  "createdAt",
  "updatedAt",
]);

const LABEL_OVERRIDES = {
  cvs: "CVS",
  cns: "CNS",
  bp: "BP",
  spo2: "SpO2",
  rbs: "RBS",
  hpi: "HPI",
  investigation_name: "Investigation",
};

const NAME_KEYS = [
  "name",
  "title",
  "lineItem",
  "refinedName",
  "medicineName",
  "drugName",
  "investigation_name",
  "testName",
  "complaint",
  "diagnosis",
  "label",
];

export const humanize = (key = "") => {
  if (LABEL_OVERRIDES[key]) return LABEL_OVERRIDES[key];
  return String(key)
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
};

const isPrimitive = (v) =>
  v === null || ["string", "number", "boolean"].includes(typeof v);

// Slate rich text ([{ type, children: [{ text }] }]) -> plain lines.
const slateToText = (value) => {
  if (!Array.isArray(value)) return null;
  const looksLikeSlate = value.every(
    (node) => node && typeof node === "object" && Array.isArray(node.children)
  );
  if (!looksLikeSlate) return null;
  const walk = (node) =>
    typeof node?.text === "string"
      ? node.text
      : (node?.children || []).map(walk).join("");
  const text = value.map(walk).join("\n").trim();
  return text;
};

// Option-coded fields ({ title, value, notes }, e.g. examination "Pallor") carry a
// numeric option code; the readable label is `title`, and value 0 means unset.
const isOptionCoded = (v) =>
  v && typeof v === "object" && !Array.isArray(v) && "title" in v && "value" in v;

const optionCodedText = (v) => {
  const notes = slateToText(v.notes) || (typeof v.notes === "string" ? v.notes.trim() : "");
  return [v.title, notes].filter(Boolean).join(". ");
};

// Checklist items (e.g. medical-history tags { name: "DM", enable: "N" }) that are
// switched off are not findings; hide them rather than listing "Enable: N".
const TOGGLE_KEY = /^(enable|enabled|isenabled|selected|isselected|checked|ischecked)$/i;
const isSwitchedOff = (v) => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const key = Object.keys(v).find((k) => TOGGLE_KEY.test(k));
  if (!key) return false;
  return [false, 0, "N", "n", "No", "false", "0"].includes(v[key]);
};

export const isEmptyValue = (value) => {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (typeof value === "boolean") return false;
  if (typeof value === "number") return false;
  const slate = slateToText(value);
  if (slate !== null) return slate === "";
  if (isOptionCoded(value)) return optionCodedText(value) === "";
  if (isSwitchedOff(value)) return true;
  if (Array.isArray(value)) return value.every(isEmptyValue);
  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([k]) => !SKIP_KEYS.has(k))
      .every(([, v]) => isEmptyValue(v));
  }
  return false;
};

const formatPrimitive = (v) => {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
};

const visibleEntries = (obj) =>
  Object.entries(obj || {}).filter(
    ([k, v]) => !SKIP_KEYS.has(k) && !isEmptyValue(v)
  );

const InlineRow = ({ obj }) => {
  const entries = visibleEntries(obj);
  return (
    <p className="tabrx-dg-inline">
      {entries.map(([k, v], i) => (
        <React.Fragment key={k}>
          {i > 0 && <span className="tabrx-dg-sep"> | </span>}
          <strong>{humanize(k)}:</strong> {formatPrimitive(v)}
        </React.Fragment>
      ))}
    </p>
  );
};

const describeItem = (item) => {
  if (isPrimitive(item)) return { name: formatPrimitive(item), rest: [] };
  const slate = slateToText(item);
  if (slate !== null) return { name: slate, rest: [] };
  const entries = visibleEntries(item);
  const nameKey = NAME_KEYS.find(
    (k) => item[k] !== undefined && isPrimitive(item[k]) && !isEmptyValue(item[k])
  );
  const rest = entries.filter(
    ([k, v]) => k !== nameKey && isPrimitive(v) && !TOGGLE_KEY.test(k)
  );
  return {
    name: nameKey ? formatPrimitive(item[nameKey]) : null,
    rest,
    nested: entries.filter(([k, v]) => k !== nameKey && !isPrimitive(v)),
  };
};

const ListValue = ({ items, depth }) => (
  <ul className="tabrx-dg-list">
    {items
      .filter((item) => !isEmptyValue(item))
      .map((item, idx) => {
        const { name, rest, nested = [] } = describeItem(item);
        return (
          <li key={idx}>
            {name && <strong>{name}</strong>}
            {rest.length > 0 && (
              <span className="tabrx-dg-meta">
                {name ? " " : ""}
                {rest
                  .map(([k, v]) => `${humanize(k)}: ${formatPrimitive(v)}`)
                  .join(" | ")}
              </span>
            )}
            {nested.map(([k, v]) => (
              <Value key={k} label={humanize(k)} value={v} depth={depth + 1} />
            ))}
          </li>
        );
      })}
  </ul>
);

const Value = ({ label, value, depth = 0 }) => {
  if (isEmptyValue(value)) return null;

  const slate = slateToText(value);
  if (slate !== null || isPrimitive(value) || isOptionCoded(value)) {
    const text =
      slate !== null
        ? slate
        : isOptionCoded(value)
        ? optionCodedText(value)
        : formatPrimitive(value);
    if (isOptionCoded(value) && label) {
      return (
        <p className={`tabrx-dg-inline depth-${depth}`}>
          <strong>{label}:</strong> {text}
        </p>
      );
    }
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <p className="tabrx-dg-text">{text}</p>
      </div>
    );
  }

  if (Array.isArray(value)) {
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <ListValue items={value} depth={depth} />
      </div>
    );
  }

  const entries = visibleEntries(value);
  const allPrimitive = entries.every(([, v]) => isPrimitive(v));
  if (allPrimitive) {
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <InlineRow obj={value} />
      </div>
    );
  }

  return (
    <div className={`tabrx-dg-group depth-${depth}`}>
      {label && <div className="tabrx-dg-group-title">{label}</div>}
      {entries.map(([k, v]) => (
        <Value key={k} label={humanize(k)} value={v} depth={depth + 1} />
      ))}
    </div>
  );
};

// Some schemas wrap everything in one form-level key (e.g. { consultationNotes: {...} }).
const WRAPPER_KEYS = new Set([
  "consultationNotes",
  "consultantNotes",
  "progressNotes",
  "assessment",
  "assessments",
  "otNotes",
  "crossReferral",
]);

const unwrap = (data) => {
  const entries = visibleEntries(data);
  if (entries.length === 1 && WRAPPER_KEYS.has(entries[0][0]) && typeof entries[0][1] === "object") {
    return entries[0][1];
  }
  return data;
};

const DigitizedContent = ({ data }) => {
  const root = unwrap(data);
  const sections = visibleEntries(root);
  if (!sections.length) {
    return (
      <p className="tabrx-dg-empty">
        The AI could not find any clinical fields in this handwriting.
      </p>
    );
  }
  return (
    <div className="tabrx-dg">
      {sections.map(([key, value]) => (
        <section key={key} className="tabrx-dg-section">
          <h4 className="tabrx-dg-section-title">{humanize(key)}</h4>
          <Value value={value} depth={1} />
        </section>
      ))}
    </div>
  );
};

export default DigitizedContent;
