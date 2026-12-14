import React, { useState } from "react";
import AgentCardShell from "./AgentCardShell";
import { IPD } from "../../../../utils/locale";
import { looksLikeHtml, sanitizeRichText } from "../utils/richText";
import { responseDotColor } from "../utils/responseStatus";

var TP_ICON_CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";

var PnIcon = function ({ name, variant, size }) {
  variant = variant || "bulk";
  size = size || 14;
  return (
    <span
      aria-hidden="true"
      className="da-tp-icon da-pn-field-bar-icon"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: "currentcolor",
        WebkitMaskImage: "url(" + TP_ICON_CDN + "/" + variant + "/" + name + ".svg)",
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        WebkitMaskSize: "contain",
        maskImage: "url(" + TP_ICON_CDN + "/" + variant + "/" + name + ".svg)",
        maskRepeat: "no-repeat",
        maskPosition: "center",
        maskSize: "contain",
      }}
    />
  );
};

var FIELD_ICONS = {
  "Chief Complaints": "medical/health",
  "Findings": "medical/stethoscope",
  "Vitals": "medical/heart-rate",
  "Additional Remarks": "content-edit/note-2",
  "Examination": "medical/stethoscope",
  "Response": "content-edit/task-square",
  "Pain": "medical/health",
  "Observation": "medical/stethoscope",
  "Intervention": "content-edit/task-square",
  "Plan": "essential/lamp",
  "Narrative": "content-edit/document-text",
};

var FieldSection = function ({ label, children }) {
  var iconName = FIELD_ICONS[label] || "content-edit/document-text";
  return (
    <div className="da-pn-field-row">
      <div className="da-pn-field-bar">
        <PnIcon name={iconName} />
        <span className="da-pn-field-label">{label}</span>
      </div>
      <span className="da-pn-field-val">{children}</span>
    </div>
  );
};

function formatNoteDate(dateStr) {
  var d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatTime(time) {
  if (!time) return "";
  var parts = time.split(":");
  var h = parseInt(parts[0], 10);
  var m = parts[1] || "00";
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 || 12;
  return h12 + ":" + m + " " + ampm;
}

var SHIFT_CLS = {
  Night: "da-pn-shift--night",
  Morning: "da-pn-shift--morning",
  Evening: "da-pn-shift--evening",
};

// Clinical-note fields are rich text in the nursing portal, so observation / intervention /
// plan can each arrive as HTML. Emphasis and lists survive sanitising; the editor's styling
// attributes do not, so the text inherits the card's own typography.
var ClinicalText = function ({ text }) {
  if (!text || typeof text !== "string") return null;
  if (!looksLikeHtml(text)) return <span className="da-pn-rich-text">{text}</span>;
  return (
    <span
      className="da-pn-rich-text"
      dangerouslySetInnerHTML={{ __html: sanitizeRichText(text) }}
    />
  );
};

var InlinePipeRow = function ({ items }) {
  var filtered = items.filter(Boolean);
  if (filtered.length === 0) return null;
  return (
    <div className="da-pn-inline-row">
      {filtered.map(function (item, i) {
        return (
          <React.Fragment key={i}>
            {i > 0 && <span className="da-pn-inline-sep">|</span>}
            <span className="da-pn-inline-val">{item}</span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

// Score and location only — the scale format ("Numeric Scale", "Faces Scale") is not clinical
// information, and the raw scale id from the observation text is meaningless to a doctor.
function buildPainItems(pain) {
  if (!pain) return [];
  var location = (pain.location || "").trim();
  var hasLocation = location && !/^(none|n\/a|not applicable)$/i.test(location);
  return [
    pain.score != null ? "Score: " + pain.score + "/10" : "",
    hasLocation ? "Location: " + location : "",
  ].filter(Boolean);
}

function buildVitalItems(vitals) {
  if (!vitals) return [];
  return [
    vitals.bp ? "BP: " + vitals.bp : "",
    vitals.hr ? "HR: " + vitals.hr + " bpm" : "",
    vitals.spo2 ? "SpO2: " + vitals.spo2 + "%" : "",
    vitals.temp ? "Temp: " + vitals.temp + " °C" : "",
    vitals.rr ? "RR: " + vitals.rr : "",
  ].filter(Boolean);
}

var NursingNoteBody = function ({ note }) {
  return (
    <div className="da-pn-body">
      {note.response && (
        <FieldSection label="Response">
          <span className="da-pn-response-dot" style={{ background: responseDotColor(note.response) }} />
          {note.response}
        </FieldSection>
      )}

      {note.pain && (
        <FieldSection label="Pain">
          <InlinePipeRow items={buildPainItems(note.pain)} />
        </FieldSection>
      )}

      {note.vitals && (
        <FieldSection label="Vitals">
          <InlinePipeRow items={buildVitalItems(note.vitals)} />
        </FieldSection>
      )}

      {note.clinicalNotes && (
        <>
          {note.clinicalNotes.observation && (
            <FieldSection label="Observation">
              <ClinicalText text={note.clinicalNotes.observation} />
            </FieldSection>
          )}
          {note.clinicalNotes.intervention && (
            <FieldSection label="Intervention">
              <ClinicalText text={note.clinicalNotes.intervention} />
            </FieldSection>
          )}
          {note.clinicalNotes.plan && (
            <FieldSection label="Plan">
              <ClinicalText text={note.clinicalNotes.plan} />
            </FieldSection>
          )}
        </>
      )}

      {note.narrative && (
        <FieldSection label="Narrative">
          <ClinicalText text={note.narrative} />
        </FieldSection>
      )}
    </div>
  );
};

function slateToText(nodes) {
  if (!nodes || !Array.isArray(nodes)) return typeof nodes === "string" ? nodes : "";
  return nodes
    .map(function (node) {
      if (typeof node === "string") return node;
      if (node.text !== undefined) return node.text;
      if (node.children) return slateToText(node.children);
      return "";
    })
    .join("");
}

function safeStr(val) {
  if (val == null) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) return slateToText(val);
  if (typeof val === "object") {
    if (val.text !== undefined) return String(val.text);
    if (val.children) return slateToText(val.children);
    return String(val.value || val.status || val.name || "");
  }
  return String(val);
}

// Same rendering rules as the progress-notes readonly view: the form structure in locale
// carries each field's options (1 → Present/WNL/Normal, 2 → Absent/Abnormal/…), the raw
// status number maps to that label, and 0/unknown status shows nothing (notes only).
var EXAM_FIELD_DEFS =
  (IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE || []).find(function (section) {
    return section.id === "examinations";
  })?.children || [];

function formatExamination(exam) {
  if (!exam) return null;
  var items = [];

  EXAM_FIELD_DEFS.forEach(function (fieldDef) {
    var field =
      exam[fieldDef.id] !== undefined
        ? exam[fieldDef.id]
        : fieldDef.id === "cynosis"
        ? exam.cyanosis
        : undefined;
    if (!field) return;
    var points = [];
    if (typeof field === "string") {
      if (field) points.push(field);
    } else if (Array.isArray(field)) {
      var text = slateToText(field);
      if (text) points.push(text);
    } else if (typeof field === "object") {
      var status = field.status != null ? field.status : field.value;
      var option = (fieldDef.options || []).find(function (opt) {
        return String(opt.value) === String(status);
      });
      if (option) points.push(option.label);
      if (field.notes) {
        var noteText = safeStr(field.notes);
        if (noteText) points.push("Notes: " + noteText);
      }
    }
    if (points.length > 0) items.push({ label: fieldDef.title, points: points });
  });

  return items.length > 0 ? items : null;
}

var MONoteBody = function ({ note }) {
  var examItems = formatExamination(note.examination);
  return (
    <div className="da-pn-body">
      {note.chiefComplaints && (
        <FieldSection label="Chief Complaints">
          <ClinicalText text={note.chiefComplaints} />
        </FieldSection>
      )}

      {note.findings && (
        <FieldSection label="Findings">
          <ClinicalText text={note.findings} />
        </FieldSection>
      )}

      {note.vitals && (
        <FieldSection label="Vitals">
          <InlinePipeRow items={buildVitalItems(note.vitals)} />
        </FieldSection>
      )}

      {examItems && (
        <FieldSection label="Examination">
          {examItems.map(function (item, i) {
            return (
              <div key={i} className="da-pn-sub-section">
                <span className="da-pn-sub-head">{item.label}</span>
                <InlinePipeRow items={item.points} />
              </div>
            );
          })}
        </FieldSection>
      )}

      {note.additionalRemarks && (
        <FieldSection label="Additional Remarks">
          <ClinicalText text={note.additionalRemarks} />
        </FieldSection>
      )}

      {note.author && (
        <div className="da-pn-footer">
          <span className="da-pn-footer-label">Filled by:</span>
          <span className="da-pn-footer-name">{note.author}</span>
          {note.role && <span className="da-pn-footer-tag">{note.role}</span>}
        </div>
      )}
    </div>
  );
};

var ProgressNotesCard = function ({ data, loading, error, noteType }) {
  var notes = Array.isArray(data) ? data : [];
  var expandedNote = useState(0);
  var expanded = expandedNote[0];
  var setExpanded = expandedNote[1];

  var isMO = noteType === "mo";
  var title = isMO ? "MO Progress Notes" : "Nursing Progress Notes";
  var emptyMsg = isMO ? "No MO notes recorded yet" : "No nursing notes recorded yet";

  return (
    <AgentCardShell icon="clipboard" title={title} loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : notes.length === 0 ? (
        <p className="da-card-empty">{emptyMsg}</p>
      ) : (
        <div className="da-pn-body-wrap">
          {notes.map(function (note, i) {
            var isExpanded = expanded === i;
            return (
              <div key={note.id || i} className={"da-pn-item" + (isExpanded ? " da-pn-item--expanded" : "")}>
                <div
                  className="da-pn-header"
                  role="button"
                  tabIndex={0}
                  onClick={function () { setExpanded(isExpanded ? -1 : i); }}
                >
                  <PnIcon name="time/clock" size={16} />
                  <div className="da-pn-meta">
                    <span className="da-pn-time">{formatTime(note.time)}, {formatNoteDate(note.date)}</span>
                    <span className="da-pn-author">{note.author}</span>
                  </div>
                  <span className={"da-pn-shift " + (SHIFT_CLS[note.shift] || "")}>{note.shift}</span>
                  <span className={"da-card-collapse-btn" + (!isExpanded ? " da-card-collapse-btn--collapsed" : "")}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                      <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
                {isExpanded && (
                  isMO ? <MONoteBody note={note} /> : <NursingNoteBody note={note} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </AgentCardShell>
  );
};

export var NursingProgressNotesCard = function (props) {
  return <ProgressNotesCard {...props} noteType="nursing" />;
};

export var MOProgressNotesCard = function (props) {
  return <ProgressNotesCard {...props} noteType="mo" />;
};

export default ProgressNotesCard;
