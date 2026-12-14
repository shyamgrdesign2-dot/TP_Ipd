import { Button, Dropdown, InputBox, TPIcon, Tooltip, DatePicker } from "@dhspl-tatvacare/tesseract-ui";
import { formatDate, parseDate, toOptions } from "./layout.js";

// List and table fields share one rule: a blank row always waits at the bottom.
// Typing in it makes it a real row; the delete button removes a real row.

function DeleteButton({ label, onClick }) {
  return (
    <Tooltip content={label}>
      <Button size="sm" variant="ghost" theme="neutral" icon={<TPIcon name="trash" size={16} />} aria-label={label} onClick={onClick} />
    </Tooltip>
  );
}

export function ListField({ field, value = [], onChange, readOnly }) {
  const items = Array.isArray(value) ? value : [];
  const shown = readOnly ? items : [...items, ""];
  // Paper shows N ruled lines; show at least that many inputs.
  while (shown.length < (field.minRows || 1)) shown.push("");

  const setItem = (i, text) => {
    const next = [...items];
    next[i] = text;
    // Empty trailing items fold back into the blank row.
    while (next.length && !next.at(-1)) next.pop();
    onChange(Array.from(next, (x) => x ?? ""));
  };
  const removeItem = (i) => onChange(items.filter((_, idx) => idx !== i));

  return (
    <div className="fs-list">
      {shown.map((item, i) => (
        <div className="fs-list__row" key={i}>
          <span className="fs-list__index">{i + 1}.</span>
          <InputBox
            size="sm"
            fullWidth
            value={item}
            readOnly={readOnly}
            placeholder={i === items.length ? field.placeholder || "Add item" : ""}
            onChange={(e) => setItem(i, e.target.value)}
          />
          {i < items.length && !readOnly ? <DeleteButton label="Remove item" onClick={() => removeItem(i)} /> : <span style={{ width: 36 }} />}
        </div>
      ))}
    </div>
  );
}

function CellInput({ column, value, onChange, readOnly }) {
  if (column.type === "select") {
    return (
      <Dropdown
        variant="seamless"
        options={toOptions(column.options)}
        value={value || ""}
        onChange={(v) => onChange(v)}
        placeholder="Select"
        disabled={readOnly}
        width="auto"
      />
    );
  }
  if (column.type === "date") {
    return (
      <DatePicker
        size="sm"
        value={parseDate(value)}
        commitMode="apply"
        onChange={({ date }) => onChange(formatDate(date))}
        disabled={readOnly}
        placeholder="Date"
      />
    );
  }
  return (
    <InputBox
      size="sm"
      variant="seamless"
      fullWidth
      type={column.type === "number" ? "number" : "text"}
      value={value || ""}
      readOnly={readOnly}
      placeholder={column.type === "number" ? "0" : "Enter"}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

const rowIsEmpty = (row) => !row || Object.values(row).every((v) => v === "" || v == null);

export function TableField({ field, value = [], onChange, readOnly }) {
  const rows = Array.isArray(value) ? value : [];
  // Paper rows are capacity, not content: show at most 3 blanks, always at least 1.
  const blankCount = readOnly ? 0 : Math.max(1, Math.min(field.rows || 1, 3) - rows.length);
  const shown = [...rows, ...Array.from({ length: blankCount }, () => ({}))];

  const setCell = (i, columnId, cellValue) => {
    const next = shown.map((r) => ({ ...r }));
    next[i][columnId] = cellValue;
    onChange(next.filter((r) => !rowIsEmpty(r)));
  };
  const removeRow = (i) => onChange(rows.filter((_, idx) => idx !== i));

  return (
    <div className="fs-table-wrap">
      <table className="fs-table">
        <thead>
          <tr>
            <th className="fs-table__num">#</th>
            {field.columns.map((c) => (
              <th key={c.id}>{c.label}</th>
            ))}
            {!readOnly && <th className="fs-table__actions" aria-label="Actions" />}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, i) => (
            <tr key={i}>
              <td className="fs-table__num">{i + 1}</td>
              {field.columns.map((c) => (
                <td key={c.id}>
                  <CellInput column={c} value={row[c.id]} readOnly={readOnly} onChange={(v) => setCell(i, c.id, v)} />
                </td>
              ))}
              {!readOnly && (
                <td className="fs-table__actions">{i < rows.length && <DeleteButton label="Remove row" onClick={() => removeRow(i)} />}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
