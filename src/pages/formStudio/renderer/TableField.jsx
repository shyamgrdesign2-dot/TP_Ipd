import React, { useEffect, useMemo, useRef, useState } from "react";
import { ClinicalTable } from "@dhspl-tatvacare/tesseract-ui";

// Editable table field on the Tesseract ClinicalTable: the first column is the
// row's lead cell, the rest follow; a blank row is always ready at the end, and
// the row menu removes or reorders rows. Value: Array<{ [columnId]: string }>.

let seq = 0;
const rowId = () => `fs-row-${Date.now().toString(36)}-${++seq}`;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const hasContent = (r) => Object.entries(r || {}).some(([k, v]) => k !== "id" && String(v ?? "").trim() !== "");

// ClinicalTable's own trailing row only becomes a row when its first cell
// "commits", which plain text cells never do: typing there showed no new row, no
// drag handle, no delete, and kept the other cells locked. So the table keeps its
// own blank row at the end: typing in it makes it a real row at once, and a fresh
// blank row appears below.
const withBlank = (rows) => (rows.length && !hasContent(rows[rows.length - 1]) ? rows : [...rows, { id: rowId() }]);

const toRows = (value) => withBlank((Array.isArray(value) ? value : []).map((r) => ({ id: rowId(), ...(r || {}) })));

const TableField = ({ field, value, onChange, readOnly = false }) => {
  const columns = useMemo(() => field.columns || [], [field.columns]);
  const [rows, setRows] = useState(() => toRows(value));
  // Values we emitted ourselves do not re-seed the rows (keeps focus and ids);
  // anything else (template, digitize, clear, JSON apply) does.
  const lastEmitted = useRef(value);
  useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    setRows(toRows(value));
  }, [value]);

  const handle = (raw) => {
    const next = withBlank(raw);
    setRows(next);
    const out = next
      .map((r) => Object.fromEntries(columns.map((c) => [c.id, r[c.id] == null ? "" : String(r[c.id])])))
      .filter((r) => Object.values(r).some((v) => v.trim() !== ""));
    lastEmitted.current = out;
    onChange(out);
  };

  const [lead, ...rest] = columns;

  // Native date cells drop text they cannot parse, so a column with handwriting
  // that is not a full date stays a text column.
  const cellType = (c) => {
    if (c.type === "select") return "select";
    if (c.type === "date") {
      const clean = rows.every((r) => !r[c.id] || ISO_DATE.test(String(r[c.id])));
      return clean ? "date" : "text";
    }
    return "text";
  };
  const header = (c) => (c.unit ? `${c.label} (${c.unit})` : c.label);

  const tableColumns = rest.map((c) => ({
    id: c.id,
    header: header(c),
    type: cellType(c),
    options: c.type === "select" ? c.options || [] : undefined,
    placeholder: readOnly ? "" : c.type === "number" ? "0" : "",
    editable: !readOnly,
    minWidth: c.type === "date" ? 150 : 120,
  }));

  if (!lead) return <p className="fs-muted">This table has no columns yet.</p>;

  return (
    <div className="fs-table">
      <ClinicalTable
        columns={tableColumns}
        name={{
          id: lead.id,
          header: header(lead),
          type: cellType(lead) === "select" ? "select" : "text",
          options: lead.type === "select" ? lead.options || [] : undefined,
          placeholder: readOnly ? "" : `Add ${lead.label.toLowerCase()}`,
          frequentlyUsedLabel: undefined,
          editable: !readOnly,
          minWidth: 180,
          expand: true,
        }}
        notes={false}
        rows={rows}
        onChange={handle}
        autoRow={false}
        showRowMenu={!readOnly}
        reorderable={!readOnly}
        deletable={!readOnly}
        density="compact"
      />
    </div>
  );
};

export default TableField;
