// One icon table for the patient rail and the form rails. Order matters: the
// first match wins. Every name was checked on the icon server (linear + bulk).
const RULES = [
  [/vital|fluid/i, "heart-rate"],
  [/medication|\bmeds\b|prescription/i, "pills"],
  [/lab|investigation/i, "test-tube"],
  [/consultant/i, "health-care"],
  [/post.?op/i, "bandage"],
  [/intra.?op/i, "cardiogram"],
  [/surgery.?team/i, "profile-2user"],
  [/\bot\b|otnotes|operative|surger(y|ies).?detail/i, "surgical-scissors-02"],
  [/diagnosis/i, "diagnosis"],
  [/referral|referring/i, "profile-2user"],
  [/discharge.?advice|follow/i, "calendar-tick"],
  [/discharge.?summary|discharge.?notes/i, "clipboard-export"],
  [/billing|\bbill/i, "receipt-text"],
  [/activity.?log/i, "clock"],
  [/medical.?record/i, "folder-2"],
  [/certificate/i, "document-favorite"],
  [/course/i, "hospital-bed"],
  [/physical|examination/i, "microscope"],
  [/functional/i, "wheelchair"],
  [/opd|visit.?history/i, "medical-record"],
  [/history/i, "medical-file"],
  [/treatment|plan/i, "task-square"],
  [/finding|impression/i, "health-condition"],
  [/complaint|basic|patient.?info/i, "user"],
  [/remark|additional/i, "note-2"],
  [/progress/i, "note-text"],
  [/assessment/i, "clipboard-tick"],
  [/prepared/i, "profile-circle"],
];

export const ipdSectionIcon = (...labels) => {
  const text = labels.filter(Boolean).join(" ");
  return RULES.find(([pattern]) => pattern.test(text))?.[1] || "document-text";
};
