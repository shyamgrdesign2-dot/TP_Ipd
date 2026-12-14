import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { isEmptyRichText } from "../../../../utils/utils";
import { richTextToPlainText } from "../../../../components/PDFGenerator/utils/richTextRenderer";

const RichTextEditor = createRemoteComponent("RichTextEditor");

export const isNonEmptyArray = (v) => Array.isArray(v) && v.length > 0;
export const isNonEmptyObject = (v) =>
  v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0;

const isRichTextArray = (v) =>
  isNonEmptyArray(v) && v.every((n) => n && typeof n === "object" && "children" in n);

/** Best-effort plain text for either a rich-text array, a plain string, or a plain string array. */
export const toDisplayText = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (isRichTextArray(value)) return richTextToPlainText(value);
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  return "";
};

export const SectionHeader = ({ icon, title }) => (
  <div className="cnp-section-header">
    {icon && <img className="cnp-section-icon" src={icon} alt={title} />}
    <div className="cnp-section-title">{title}</div>
  </div>
);

/** Matches the app's real rich-text-editor readonly rendering (Consultant/Progress Notes). */
export const RichText = ({ content }) => {
  if (isRichTextArray(content)) {
    if (isEmptyRichText(content)) return null;
    return (
      <RichTextEditor
        showActionBtns={false}
        showAutoFill={false}
        showMagicPenGif={false}
        width={"100%"}
        showMicrophone={false}
        showToolbar={false}
        readOnly={true}
        className="rich-text-editor-container-readonly"
        initialValue={content}
        setNewAutoFillTextToAppend={() => {}}
      />
    );
  }
  const text = toDisplayText(content);
  if (!text) return null;
  return (
    <div className="rich-text-editor-container-readonly">
      <p style={{ whiteSpace: "pre-wrap" }}>{text}</p>
    </div>
  );
};

/** Pipe-separated inline key:value row, matching ConsultantNotesPreview's `.cnp-vitals-inline`. */
export const InlinePairs = ({ data = {}, labels = {}, units = {} }) => {
  const entries = Object.entries(data || {}).filter(
    ([, v]) => v !== "" && v !== null && v !== undefined && typeof v !== "object"
  );
  if (!entries.length) return null;
  return (
    <div className="cnp-vitals-inline">
      {entries.map(([key, value], index) => (
        <React.Fragment key={key}>
          <span className="cnp-vitals-label">{labels[key] || key}:</span>
          <span className="cnp-vitals-value"> {value}{units[key] || ""}</span>
          {index < entries.length - 1 && (
            <span className="cnp-vitals-separator"> | </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export const SimpleTable = ({ columns, data }) => {
  if (!isNonEmptyArray(data)) return null;
  return (
    <div className="table-responsive">
      <table className="research-readonly-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={row?.unique_id || row?._id || i}>
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(row) : row?.[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const formatDateTime = (date, time) => {
  if (date && time && date === time) return date;
  if (date && time) return `${date} ${time}`;
  return date || time || "";
};
