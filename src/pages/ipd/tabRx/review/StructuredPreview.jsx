import React from "react";
import { VITAL_FIELDS, getReviewSchema, isSectionEmpty } from "./reviewSchemas";
import "./IpdTabRxReview.scss";

// Read-only render of reviewed (structured) digitized data, in the same visual
// language as the IPD readable forms: purple section titles, "Key: value | ..." rows.

const joinRow = (pairs) =>
  pairs.map(([label, v], i) => (
    <React.Fragment key={label}>
      {i > 0 && <span className="tabrx-dg-sep"> | </span>}
      <strong>{label}:</strong> {v}
    </React.Fragment>
  ));

const renderSection = (section, value) => {
  switch (section.type) {
    case "vitals": {
      const pairs = VITAL_FIELDS.filter((f) => String(value?.[f.key] || "").trim()).map((f) => [
        f.label,
        `${value[f.key]}${f.unit && !String(value[f.key]).includes(f.unit) ? ` ${f.unit}` : ""}`,
      ]);
      return <p className="tabrx-dg-inline">{joinRow(pairs)}</p>;
    }
    case "list":
      return (
        <ul className="tabrx-dg-list">
          {value.filter((s) => String(s).trim()).map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      );
    case "meds":
      return (
        <table className="sp-meds">
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Dose</th>
              <th>Frequency</th>
              <th>Duration</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {value.filter((m) => m?.name?.trim()).map((m, i) => (
              <tr key={i}>
                <td>{m.name}</td>
                <td>{m.dose || "-"}</td>
                <td>{m.frequency || "-"}</td>
                <td>{m.duration || "-"}</td>
                <td>{m.notes || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "exam":
      return (
        <ul className="tabrx-dg-list">
          {Object.entries(value || {})
            .filter(([, v]) => String(v || "").trim())
            .map(([k, v]) => (
              <li key={k}>
                <strong>{k}:</strong> {v}
              </li>
            ))}
        </ul>
      );
    case "group": {
      const pairs = section.fields
        .filter((f) => String(value?.[f.key] || "").trim())
        .map((f) => [f.label, value[f.key]]);
      return <p className="tabrx-dg-inline">{joinRow(pairs)}</p>;
    }
    default:
      return <p className="tabrx-dg-text">{value}</p>;
  }
};

const StructuredPreview = ({ formKey, values }) => {
  const sections = getReviewSchema(formKey).filter((s) => !isSectionEmpty(s, values?.[s.key]));
  if (!sections.length) {
    return <p className="tabrx-dg-empty">No structured details were recorded.</p>;
  }
  return (
    <div className="tabrx-dg">
      {sections.map((section) => (
        <section key={section.key} className="tabrx-dg-section">
          <h4 className="tabrx-dg-section-title">{section.title}</h4>
          {renderSection(section, values[section.key])}
        </section>
      ))}
    </div>
  );
};

export default StructuredPreview;
