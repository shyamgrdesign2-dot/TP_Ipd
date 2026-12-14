import React, { useState, useMemo, useCallback } from "react";
import ReactDOM from "react-dom";
import usePatientContext from "../stores/patientContext";
import {
  getIpdTabSections,
  IPD_CAPTURE_TABS,
} from "../../neoCaptures/utils/ipdDigitizedUtils";
import { putNeoConsultation } from "../../../../api/services/ApiNeoSapienVoice";

const TAB_KEY_TO_FORM_LABEL = {
  assessments: "Assessment",
  consultant: "Consultant Notes",
  progress: "Progress Notes",
  ot: "OT Notes",
  cross_referral: "Cross Referral",
  discharge: "Discharge Summary",
};

const TAB_KEY_TO_MENU_ID = {
  assessments: "assessment",
  consultant: "consultantNotes",
  progress: "progress",
  ot: "otNotes",
  cross_referral: "crossReferral",
  discharge: "dischargeSummary",
};

const TP_ICON_CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";

const SECTION_ICON_MAP = {
  activity: "content-edit/task-square",
  diagnosis: "medical/health",
  pill: "medical/give-pill",
  lab: "medical/lab",
  stethoscope: "medical/stethoscope",
  lightbulb: "essential/lamp",
  vitals: "medical/heart-rate",
  building: "medical/hospital",
  user: "users/profile-circle",
  clipboard: "content-edit/clipboard-text",
  note: "content-edit/note-2",
};

const SectionIcon = ({ icon, size }) => {
  const name = SECTION_ICON_MAP[icon] || "medical/activity";
  const s = size || 14;
  return (
    <span
      aria-hidden="true"
      className="da-tp-icon da-pendant-section-icon"
      style={{
        display: "inline-block",
        width: s,
        height: s,
        flexShrink: 0,
        backgroundColor: "currentcolor",
        WebkitMaskImage: `url(${TP_ICON_CDN}/bulk/${name}.svg)`,
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        WebkitMaskSize: "contain",
        maskImage: `url(${TP_ICON_CDN}/bulk/${name}.svg)`,
        maskRepeat: "no-repeat",
        maskPosition: "center",
        maskSize: "contain",
      }}
    />
  );
};

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
    <path d="M16 12.9v4.2c0 3.5-1.4 4.9-4.9 4.9H6.9C3.4 22 2 20.6 2 17.1v-4.2C2 9.4 3.4 8 6.9 8h4.2c3.5 0 4.9 1.4 4.9 4.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M22 6.9v4.2c0 3.5-1.4 4.9-4.9 4.9H16v-3.1C16 9.4 14.6 8 11.1 8H8V6.9C8 3.4 9.4 2 12.9 2h4.2C20.6 2 22 3.4 22 6.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const TickIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
    <path d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10 10-4.49 10-10S17.51 2 12 2zm4.78 7.7l-5.67 5.67a.75.75 0 01-1.06 0l-2.83-2.83a.754.754 0 010-1.06c.29-.29.77-.29 1.06 0l2.3 2.3 5.14-5.14c.29-.29.77-.29 1.06 0 .29.29.29.76 0 1.06z" fill="#22c55e" />
  </svg>
);

const SplitBody = ({ items }) => (
  <div className="da-pendant-split-row">
    {items.map((item, i) => (
      <React.Fragment key={i}>
        {item.meta ? (
          <>
            <span className="da-pendant-split-label">{item.title}:&nbsp;</span>
            <span className="da-pendant-split-val">{item.meta}</span>
          </>
        ) : (
          <span className="da-pendant-split-val">{item.title}</span>
        )}
        {i < items.length - 1 && <span className="da-pendant-split-sep">|</span>}
      </React.Fragment>
    ))}
  </div>
);

const BulletsBody = ({ items }) => (
  <ul className="da-pendant-bullet-list">
    {items.map((item, i) => (
      <li key={i} className="da-pendant-bullet-item">
        <span className="da-pendant-bullet-dot" aria-hidden>&#x2022;</span>
        <span>
          <span className="da-pendant-bullet-text">{item.title}</span>
          {item.meta && (
            <span className="da-pendant-bullet-meta"> &middot; {item.meta}</span>
          )}
        </span>
      </li>
    ))}
  </ul>
);

const MedsBody = ({ items }) => (
  <div className="da-pendant-med-list">
    {items.map((item, i) => (
      <div key={i} className="da-pendant-med-row">
        <span className="da-pendant-med-name">{item.title}</span>
        {item.meta && (
          <>
            <span className="da-pendant-med-sep"> &middot; </span>
            <span className="da-pendant-med-meta">{item.meta}</span>
          </>
        )}
      </div>
    ))}
  </div>
);

const renderSectionBody = (section) => {
  if (!section.items?.length) return null;
  switch (section.layout) {
    case "split":
      return <SplitBody items={section.items} />;
    case "meds":
      return <MedsBody items={section.items} />;
    case "bullets":
    default:
      return <BulletsBody items={section.items} />;
  }
};

const NoteSection = ({ section, onCopy, copying }) => {
  const copyKey = section.copyKey ?? section.key;
  const displayLabel = section.labelBase || section.label;

  return (
    <div className="da-pendant-section">
      <div className="da-pendant-section-bar">
        <SectionIcon icon={section.icon} />
        <span className="da-pendant-section-label">{displayLabel}</span>
        <button
          type="button"
          className="da-pendant-copy-btn"
          disabled={copying === copyKey}
          onClick={() => onCopy(copyKey, section)}
          aria-label={`Copy ${displayLabel}`}
        >
          <CopyIcon />
        </button>
      </div>
      {section.items?.length > 0 && (
        <div className="da-pendant-section-body">
          {!section.noteGroup && section.ts && (
            <span className="da-pendant-section-ts">{section.ts}</span>
          )}
          {renderSectionBody(section)}
        </div>
      )}
    </div>
  );
};

const SHIFT_CLS = {
  Night: "da-pn-shift--night",
  Morning: "da-pn-shift--morning",
  Evening: "da-pn-shift--evening",
};

function formatNoteTime(time) {
  if (!time) return "";
  if (/[APap][Mm]/.test(time)) return time.trim();
  var parts = time.split(":");
  var h = parseInt(parts[0], 10);
  if (isNaN(h)) return time;
  var m = parts[1] || "00";
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 || 12;
  return h12 + ":" + m + " " + ampm;
}

function formatNoteDate(dateStr) {
  if (!dateStr) return "";
  var d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const NoteGroupCard = ({ group, sections, onCopy, copying }) => {
  const meta = group;
  const timeStr = formatNoteTime(meta.time);
  const dateStr = formatNoteDate(meta.date);
  const headerText = [timeStr, dateStr].filter(Boolean).join(", ");

  return (
    <div className="da-pendant-note-card">
      <div className="da-pendant-note-card-header">
        <span
          aria-hidden="true"
          className="da-tp-icon"
          style={{
            display: "inline-block",
            width: 16,
            height: 16,
            flexShrink: 0,
            backgroundColor: "currentcolor",
            WebkitMaskImage: `url(${TP_ICON_CDN}/bulk/time/clock.svg)`,
            WebkitMaskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            WebkitMaskSize: "contain",
            maskImage: `url(${TP_ICON_CDN}/bulk/time/clock.svg)`,
            maskRepeat: "no-repeat",
            maskPosition: "center",
            maskSize: "contain",
          }}
        />
        <div className="da-pendant-note-card-meta">
          {headerText && <span className="da-pendant-note-card-time">{headerText}</span>}
          {meta.author && <span className="da-pendant-note-card-author">{meta.author}</span>}
        </div>
        {meta.shift && (
          <span className={`da-pendant-note-card-shift ${SHIFT_CLS[meta.shift] || ""}`}>
            {meta.shift}
          </span>
        )}
      </div>
      <div className="da-pendant-note-card-body">
        {sections.map((section) => (
          <NoteSection
            key={section.key}
            section={section}
            onCopy={onCopy}
            copying={copying}
          />
        ))}
      </div>
    </div>
  );
};

function groupSectionsByNote(sections) {
  const groups = [];
  let currentGroup = null;

  sections.forEach((section) => {
    if (section.noteGroup) {
      const idx = section.noteGroup.index;
      if (!currentGroup || currentGroup.index !== idx) {
        currentGroup = { index: idx, meta: section.noteGroup, sections: [] };
        groups.push(currentGroup);
      }
      currentGroup.sections.push(section);
    } else {
      groups.push({ index: null, meta: null, sections: [section] });
      currentGroup = null;
    }
  });

  return groups;
}

const MODULE_COPY_KEYS = new Set([
  "ASSESSMENTS",
  "CONSULTANT_NOTES",
  "PROGRESS_NOTES",
  "OT_NOTES",
  "CROSS_REFERRAL",
  "DISCHARGE_SUMMARY",
]);

/** Map pendant copy intent → voice sidebar / form apply tokens. */
function resolveFormCopyKeys(tabDef, tabKey, sectionCopyKey) {
  // Per-card copy uses granular keys (presentingComplaints, vitals, …)
  if (sectionCopyKey && !MODULE_COPY_KEYS.has(sectionCopyKey)) {
    return [sectionCopyKey];
  }

  const moduleKey = tabDef?.copyKey || tabKey;
  // Full module copy → "all" so applyConsultationCopyToForm fills the open form
  if (
    MODULE_COPY_KEYS.has(moduleKey) ||
    ["assessments", "progress", "consultant", "ot", "cross_referral", "discharge"].includes(
      tabKey
    )
  ) {
    return ["all"];
  }

  return [moduleKey];
}

const PendantNotesView = ({ tabKey, digitizedOutput, consultation }) => {
  const patientId = usePatientContext((s) => s.patientId);
  const admissionId = usePatientContext((s) => s.admissionId);
  const [copying, setCopying] = useState(null);
  const [toast, setToast] = useState(null);

  const tabDef = IPD_CAPTURE_TABS.find((t) => t.key === tabKey);

  const sections = useMemo(
    () => getIpdTabSections(digitizedOutput, tabKey),
    [digitizedOutput, tabKey]
  );

  const hasNoteGroups = sections.some((s) => s.noteGroup);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const doCopyToForm = useCallback(
    async (copyKeys) => {
      if (!consultation?.id && !consultation?._id) return false;
      try {
        await putNeoConsultation({
          consultationId: consultation.id || consultation._id,
          patientUniqueId: patientId,
          admissionId,
          copy: Array.isArray(copyKeys) ? copyKeys : [copyKeys],
        });
        usePatientContext.getState().bumpCopyTrigger();
        return true;
      } catch {
        return false;
      }
    },
    [consultation, patientId, admissionId]
  );

  const formLabel = TAB_KEY_TO_FORM_LABEL[tabKey] || "Form";
  const targetMenuId = TAB_KEY_TO_MENU_ID[tabKey];

  const handleCopySection = useCallback(
    async (copyKey, section) => {
      setCopying(copyKey);
      const keys = resolveFormCopyKeys(tabDef, tabKey, copyKey);
      const ok = await doCopyToForm(keys);
      if (ok) {
        showToast(`${section.labelBase || section.label} copied to ${formLabel}`);
        if (targetMenuId) {
          usePatientContext.getState().setActiveFormId(targetMenuId);
        }
      } else {
        showToast("Copy failed");
      }
      setCopying(null);
    },
    [doCopyToForm, tabDef, tabKey, showToast, formLabel, targetMenuId]
  );

  const handleCopyToForm = useCallback(async () => {
    setCopying("rxpad");
    const keys = resolveFormCopyKeys(tabDef, tabKey, null);
    const ok = await doCopyToForm(keys);
    if (ok) {
      showToast("Copied to " + formLabel);
      if (targetMenuId) {
        usePatientContext.getState().setActiveFormId(targetMenuId);
      }
    } else {
      showToast("Copy failed");
    }
    setCopying(null);
  }, [doCopyToForm, tabDef, tabKey, showToast, formLabel, targetMenuId]);

  if (!sections.length) {
    return (
      <div className="da-pendant-empty">
        No digitized notes available.
      </div>
    );
  }

  const noteGroups = hasNoteGroups ? groupSectionsByNote(sections) : null;

  return (
    <div className="da-pendant-notes">
      <div className="da-pendant-sections-list">
        {hasNoteGroups
          ? noteGroups.map((group, gi) =>
              group.meta ? (
                <NoteGroupCard
                  key={`group_${group.index}`}
                  group={group.meta}
                  sections={group.sections}
                  onCopy={handleCopySection}
                  copying={copying}
                />
              ) : (
                group.sections.map((section) => (
                  <NoteSection
                    key={section.key}
                    section={section}
                    onCopy={handleCopySection}
                    copying={copying}
                  />
                ))
              )
            )
          : sections.map((section) => (
              <NoteSection
                key={section.key}
                section={section}
                onCopy={handleCopySection}
                copying={copying}
              />
            ))}
      </div>

      <div className="da-pendant-sticky-footer">
        <button
          type="button"
          className="da-pendant-cta da-pendant-cta--outline"
          disabled={copying === "rxpad"}
          onClick={handleCopyToForm}
        >
          <CopyIcon />
          Copy to {formLabel}
        </button>
      </div>

      {toast && ReactDOM.createPortal(
        <div className="da-pendant-toast"><TickIcon /> {toast}</div>,
        document.body
      )}
    </div>
  );
};

export default React.memo(PendantNotesView);
