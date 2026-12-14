/**
 * ipdTabRxReviewHelpers: pure value mapping of the digitize review page (OT surgery merge, the
 * Progress-only fallback form <-> values, split limits). Shared by the legacy view
 * (IpdTabRxReview.jsx), its controller and the v2 view (v2/handwritten/TabRxReviewV2.jsx).
 * Moved VERBATIM from IpdTabRxReview.jsx lines 34-116 (git HEAD 69d3d75dc); only `export`
 * was added. Do not edit behaviour here.
 */

export const withOtSurgery = (formKey, values, note) => {
  const base = values && typeof values === "object" ? values : {};
  if (formKey !== "otNotes") return base;
  const bag = note?.otNotes || note || {};
  const surgery =
    bag.surgeryDetails && typeof bag.surgeryDetails === "object"
      ? bag.surgeryDetails
      : null;
  const surgeon = bag.surgeryTeam?.primarySurgeon;
  if (!surgery && !surgeon) return base;
  const current =
    base.surgeryDetails && typeof base.surgeryDetails === "object"
      ? base.surgeryDetails
      : {};
  const surgeonText = Array.isArray(surgeon)
    ? surgeon
        .map((item) => (typeof item === "string" ? item : item?.name || ""))
        .filter(Boolean)
        .join(", ")
    : typeof surgeon === "string"
      ? surgeon
      : surgeon?.name || "";
  const procedureText = Array.isArray(surgery?.procedureName)
    ? surgery.procedureName
        .map((item) => (typeof item === "string" ? item : item?.name || ""))
        .filter(Boolean)
        .join(", ")
    : surgery?.procedureName || "";
  const filled = {
    procedureName: procedureText,
    surgeryDate: surgery?.surgeryDate || "",
    surgeryStartTime: surgery?.surgeryStartTime || "",
    surgeryEndTime: surgery?.surgeryEndTime || "",
    primarySurgeon: surgeonText,
  };
  Object.entries(current).forEach(([key, value]) => {
    if (value != null && String(value).trim() !== "") filled[key] = value;
  });
  return { ...base, surgeryDetails: filled };
};

export const emptyVitals = () => ({
  bloodPressure: "",
  temperature: "",
  heartRate: "",
  respiratoryRate: "",
});

export const valuesToForm = (values) => {
  const root = values?.root && typeof values.root === "object" ? values.root : {};
  const vitals =
    values?.vitals && typeof values.vitals === "object"
      ? values.vitals
      : emptyVitals();
  return {
    date: root.date || "",
    time: root.time || "",
    chiefComplaint: root.chiefComplaint || "",
    findings: root.findings || "",
    additionalRemarks: root.additionalRemarks || "",
    vitals: {
      bloodPressure: vitals.bloodPressure || "",
      temperature: vitals.temperature || "",
      heartRate: vitals.heartRate || "",
      respiratoryRate: vitals.respiratoryRate || "",
    },
  };
};

export const formToValues = (form) => ({
  root: {
    date: form.date,
    time: form.time,
    chiefComplaint: form.chiefComplaint,
    findings: form.findings,
    additionalRemarks: form.additionalRemarks,
  },
  vitals: { ...form.vitals },
});

export const SPLIT_MIN = 30;
export const SPLIT_MAX = 70;
export const clampSplit = (pct) => Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, pct));
