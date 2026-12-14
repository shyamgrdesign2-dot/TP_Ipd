/**
 * RxRows: repeating clinical rows in the house writing format (owner, 07-Dec-2026), never a table
 * and never "Key: value | Key: value":
 *   result rows (only a value / result, with its unit) -> "Hb: 12.8 g/dL | TLC: 14,600 /cumm"
 *   medicine-like rows (dose, frequency, duration ...) -> numbered list:
 *       Tab Metformin 500 mg
 *       1 tab | 1-0-1 | Ongoing
 * Dividers are light. Presentation only: callers pass the raw saved rows.
 *
 * A part with `plain: true` never shows a label (callers that pass already-formatted values).
 * rowsFromItems(items): [{ name, parts: [{ key, value }] }] from saved objects ({ name | title,
 * ...fields, field__unit }), units joined to their values, empty and image fields dropped.
 */
import React from "react";
import styles from "./RxRows.module.css";

// Same rule as tabRx/utils/digitizedDisplay withUnit (inlined: the kit must not import the API layer).
const withUnit = (text, unit) => {
  const value = text == null ? "" : String(text).trim();
  const suffix = unit == null ? "" : String(unit).trim();
  if (!value || !suffix) return value;
  if (value.toLowerCase().includes(suffix.toLowerCase())) return value;
  if (/^[/%°]/.test(suffix)) return `${value}${suffix}`;
  return `${value} ${suffix}`;
};

// Values that read on their own in Rx order (no label needed): "1 tab | 1-0-1 | Ongoing".
const SELF_EVIDENT = /^(dose|dosage|unitperdose|unit_per_dose|frequency|freq|duration|when|timing|route|quantity|qty|instructions?|notes?|remarks?|value|result|reading)$/i;
const humanize = (key) =>
  String(key)
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());

const RESULT_KEYS = /^(value|result|reading|observedvalue|observed_value|finding)$/i;
const isImage = (v) => typeof v === "string" && /^data:image\//i.test(v.trim());
const filled = (v) => v != null && String(v).trim() !== "" && typeof v !== "object" && !isImage(v);

export function rowsFromItems(items = []) {
  if (!Array.isArray(items)) return null;
  const rows = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const name = item.name || item.title || item.text;
    if (!name) return null;
    const parts = Object.entries(item)
      .filter(([k, v]) => !["name", "title", "text"].includes(k) && !k.endsWith("__unit") && filled(v))
      .map(([k, v]) => ({ key: k, value: withUnit(v, item[`${k}__unit`]) }));
    rows.push({ name: String(name), parts });
  }
  return rows.length ? rows : null;
}

const Sep = () => <span className={styles.sep} aria-hidden="true">|</span>;

export default function RxRows({ rows = [], label }) {
  if (!rows.length) return null;
  const results = rows.every((r) => r.parts.length === 1 && RESULT_KEYS.test(r.parts[0].key));
  if (results) {
    return (
      <p className={styles.results} aria-label={label}>
        {rows.map((r, i) => (
          <span className={styles.result} key={`${r.name}-${i}`}>
            {i ? <Sep /> : null}
            <span className={styles.label}>{r.name}:</span> <span className={styles.value}>{r.parts[0]?.value || "-"}</span>
          </span>
        ))}
      </p>
    );
  }
  // One line per row, as pointers (owner, 07-Dec-2026): the name, then its details on the same
  // line. A row whose only detail is a note reads "CBC, LFT (Tomorrow morning)".
  return (
    <ul className={styles.list} aria-label={label}>
      {rows.map((r, i) => {
        const single = r.parts.length === 1 && (r.parts[0].plain || SELF_EVIDENT.test(r.parts[0].key)) && !RESULT_KEYS.test(r.parts[0].key);
        return (
          <li className={styles.item} key={`${r.name}-${i}`}>
            <span className={styles.name}>{r.name}</span>
            {single ? (
              <span className={styles.details}>{` (${r.parts[0].value})`}</span>
            ) : r.parts.length ? (
              <span className={styles.details}>
                {r.parts.map((p) => (
                  <React.Fragment key={p.key}>
                    <Sep />
                    {/* A time point or other non-obvious field keeps its label ("At admission: 3.4"). */}
                    {p.plain || SELF_EVIDENT.test(p.key) ? null : <span className={styles.partLabel}>{`${p.label || humanize(p.key)}: `}</span>}
                    <span className={styles.partValue}>{p.value}</span>
                  </React.Fragment>
                ))}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
