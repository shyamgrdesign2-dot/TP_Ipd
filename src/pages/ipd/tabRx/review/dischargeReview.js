// Written Discharge Summary: the review form and its mapping to and from the
// discharge summary data shape. The written summary is kept apart from the Smart
// (automated) summary: nothing from the stay is pulled into it.
//
// Self-contained on purpose (no imports from reviewSchemas.js, which imports this
// file): the two modules would otherwise form an import cycle at load time.
import { DISCHARGE_EXAM_ITEMS, fromFormValues } from "./dischargeFormSchema";

const VITALS = [
  { key: "pulse", canon: "pulse", from: ["pulse", "pulseRate", "heartRate"] },
  { key: "bloodPressure", canon: "bloodPressure", from: ["bloodPressure", "bp"] },
  { key: "temperature", canon: "temperature", from: ["temperature", "temp"] },
  { key: "spo2", canon: "spo2", from: ["spo2", "spO2", "oxygenSaturation"] },
  { key: "respiratoryRate", canon: "respiratoryRate", from: ["respiratoryRate", "rr"] },
  { key: "weight", canon: "weight", from: ["weight"] },
  { key: "height", canon: "height", from: ["height"] },
  { key: "rbs", canon: "generalRbs", from: ["generalRbs", "generalRBS", "rbs", "randomBloodSugar"] },
];

// General Examination config ids (IPD.DEFAULT_ASSESSMENTS_FORM_STRUCTURE; note the
// backend id "cynosis"). Items without a slot are kept as lines in "others".
const EXAM_SLOTS = {
  Pallor: "pallor",
  Clubbing: "clubbing",
  Cyanosis: "cynosis",
  Lymphadenopathy: "lymphadenopathy",
  Edema: "edema",
  Hydration: "hydration",
  CVS: "cvs",
  RS: "breast_chest",
  Abdomen: "abdomen",
  CNS: "neurological_psychosocial",
};
const EXAM_OPTION_VALUES = { present: 1, absent: 2, normal: 1, dehydrated: 2, wnl: 1, abnormal: 2 };

// ---- Review schema ------------------------------------------------------------------
// Same field types as reviewSchemas.js. `group` is the summary section heading the
// field sits under (the Automated form's sections).
const G = {
  dx: "Diagnosis & Surgery",
  history: "Patient History",
  exam: "Physical Examination at Admission",
  course: "Course in Hospital",
  notes: "Discharge Notes",
  advice: "Discharge Advice",
  followUp: "Follow-up",
};

export const DISCHARGE_REVIEW_SCHEMA = [
  { key: "provisionalDiagnosis", title: "Provisional Diagnosis", type: "list", group: G.dx },
  { key: "finalDiagnosis", title: "Final Diagnosis", type: "list", group: G.dx },
  { key: "surgeriesPerformed", title: "Surgeries Performed", type: "list", group: G.dx },
  { key: "presentingComplaints", title: "Presenting Complaints", type: "list", group: G.history },
  { key: "pastMedicalHistory", title: "Past Medical History", type: "list", group: G.history },
  { key: "admissionVitals", title: "Vitals at Admission", type: "vitals", group: G.exam },
  { key: "examination", title: "General Examination", type: "exam", items: DISCHARGE_EXAM_ITEMS, group: G.exam },
  { key: "courseInHospital", title: "Course in Hospital", type: "textarea", group: G.course },
  { key: "treatmentGiven", title: "Treatment Given", type: "list", group: G.course },
  { key: "patientCondition", title: "Condition at Discharge", type: "textarea", group: G.notes },
  { key: "dischargeVitals", title: "Vitals at Discharge", type: "vitals", group: G.notes },
  { key: "dischargeMedications", title: "Discharge Medications", type: "meds", group: G.notes },
  { key: "diet", title: "Diet", type: "list", group: G.advice },
  { key: "physicalActivities", title: "Physical Activity", type: "list", group: G.advice },
  { key: "warningSigns", title: "When to Seek Urgent Care", type: "textarea", group: G.advice },
  { key: "otherAdvice", title: "Other Advice", type: "textarea", group: G.advice },
  {
    key: "followUp",
    title: "Follow-up",
    type: "group",
    group: G.followUp,
    fields: [
      { key: "date", label: "Follow-up Date" },
      { key: "doctor", label: "Follow-up With" },
    ],
  },
  { key: "followUpNotes", title: "Follow-up Instructions", type: "textarea", group: G.followUp },
];

// ---- small helpers --------------------------------------------------------------------
const lc = (s) => String(s || "").toLowerCase();
const str = (v) => {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return v === 0 ? "" : String(v);
  return "";
};
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const obj = (v) => (isObj(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v : []);

const isSlate = (v) => Array.isArray(v) && v.length > 0 && v.every((n) => n && Array.isArray(n.children));
const leafText = (n) => (typeof n?.text === "string" ? n.text : arr(n?.children).map(leafText).join(""));
// One line per paragraph / list item.
const richLines = (v) => {
  if (typeof v === "string") return v.split("\n");
  if (!isSlate(v)) return [];
  const out = [];
  const walk = (nodes) =>
    nodes.forEach((n) => {
      const kids = arr(n?.children);
      if (kids.some((k) => Array.isArray(k?.children))) walk(kids);
      else out.push(leafText(n));
    });
  walk(v);
  return out;
};
const richText = (v) => richLines(v).map((s) => s.trim()).filter(Boolean).join("\n");
const toRich = (text) => {
  const t = String(text || "").trim();
  return t ? t.split("\n").map((line) => ({ type: "paragraph", children: [{ text: line }] })) : [];
};
const toBulletedRich = (items) => {
  const clean = arr(items).map((s) => String(s).trim()).filter(Boolean);
  return clean.length
    ? [{ type: "bulleted-list", children: clean.map((t) => ({ type: "list-item", children: [{ text: t }] })) }]
    : [];
};

const NAME_KEYS = ["tds_name", "name", "title", "tmm_medicine_name", "lineItem", "label"];
const itemName = (item) => {
  if (typeof item === "string") return item.trim();
  if (!isObj(item)) return "";
  const k = NAME_KEYS.find((key) => typeof item[key] === "string" && item[key].trim());
  return k ? item[k].trim() : "";
};
const names = (v) => {
  if (isSlate(v)) return richLines(v).map((s) => s.trim()).filter(Boolean);
  if (typeof v === "string") return v.split(/\n|;/).map((s) => s.trim()).filter(Boolean);
  return arr(v).map(itemName).filter(Boolean);
};

const vitalValue = (v) => (isObj(v) ? str(v.value ?? v.title) : str(v));
const readVitals = (src) => {
  const v = obj(src);
  const out = {};
  VITALS.forEach((f) => {
    const aliases = [f.canon, ...f.from].map(lc);
    const k = Object.keys(v).find((key) => aliases.includes(lc(key)) && vitalValue(v[key]));
    out[f.key] = k ? vitalValue(v[k]) : "";
  });
  return out;
};
const writeVitals = (values) => {
  const out = {};
  VITALS.forEach((f) => {
    out[f.canon] = String(values?.[f.key] || "").trim();
  });
  return out;
};

const surgeryText = (s) => {
  if (!isObj(s)) return str(s);
  const name = Array.isArray(s.procedureName) ? s.procedureName.filter(Boolean).join(", ") : str(s.procedureName);
  const date = str(s.surgeryDate || s.dateOfSurgery);
  return name ? (date ? `${name} (${date})` : name) : "";
};

const medFrequency = (m) => {
  if (str(m.frequency)) return str(m.frequency);
  if (str(m.tmm_freq_type_name)) return str(m.tmm_freq_type_name);
  const slots = ["tcm_tmm_freq_morning", "tcm_tmm_freq_afternoon", "tcm_tmm_freq_night"].map((k) => m[k]);
  return slots.some((x) => x != null && x !== "" && Number(x) !== 0) ? slots.map((x) => x || 0).join("-") : "";
};
const medDuration = (m) => {
  if (str(m.duration)) return str(m.duration);
  const days = str(m.tmm_days);
  const type = str(m.tmm_duration_type);
  if (days && Number(days) !== 0) return `${days} ${type.replace("(s)", "s")}`.trim();
  return type && !/^day|^week|^month|^year/i.test(type) ? type : "";
};
const medRow = (m) =>
  !isObj(m)
    ? { name: str(m), dose: "", frequency: "", duration: "", notes: "" }
    : {
        name: itemName(m) || str(m.medicineName || m.drugName),
        dose: str(m.dose || m.tmm_dosage_unit_name || m.unitPerDose),
        frequency: medFrequency(m),
        duration: medDuration(m),
        notes: str(m.notes || m.tmm_remarks || m.instructions),
      };

const readExam = (generalExamination, others) => {
  const exam = obj(generalExamination);
  const otherLines = richLines(others);
  const out = {};
  DISCHARGE_EXAM_ITEMS.forEach((label) => {
    const slot = EXAM_SLOTS[label] || (exam[lc(label)] ? lc(label) : null);
    const item = slot ? exam[slot] : undefined;
    let text = isObj(item) ? str(item.title) || richText(item.notes) : str(item);
    if (!text) {
      const re = new RegExp(`^\\s*${label}\\s*:\\s*`, "i");
      const line = otherLines.find((l) => re.test(l));
      text = line ? line.replace(re, "").trim() : "";
    }
    out[label] = text;
  });
  return out;
};

const readChronology = (summary) => {
  const list = arr(summary);
  if (list.length && (list[0]?.day || list[0]?.date)) {
    return list
      .map((e) => {
        const text = leafText(e).trim() || str(e?.text);
        const when = [str(e?.day), str(e?.date)].filter(Boolean).join(", ");
        return [when, text].filter(Boolean).join(": ");
      })
      .filter(Boolean)
      .join("\n");
  }
  return richText(summary);
};

const readFollowUp = (data) => {
  const fu = data.followUp;
  const first = Array.isArray(fu) ? fu.find((x) => x && (x.date || arr(x.doctor).length)) : null;
  if (first) {
    return { date: str(first.date), doctor: arr(first.doctor).map(itemName).filter(Boolean).join(", ") };
  }
  const single = obj(fu);
  return {
    date: str(single.date || data.followUpDate),
    doctor: itemName(single.doctor) || itemName(data.followUpDoctor) || str(single.doctor),
  };
};

// ---- backend / AI shape -> review values ---------------------------------------------------
// Reads the discharge summary shape (GET /discharged-summary, the smart-rx output,
// which may nest it under `dischargeSummary`, or a saved written entry).
export const readDischargeData = (input) => {
  if (input && input.__formStudioValues) return fromFormValues(input.__formStudioValues);
  const data = obj(isObj(input?.dischargeSummary) ? input.dischargeSummary : input);
  const dx = obj(data.diagnosisAndSurgery);
  const history = obj(data.patientHistory);
  const pe = obj(data.physicalExamination);
  const course = obj(data.courseInHospital);
  const notes = obj(data.dischargeNotes);
  const advice = obj(data.dischargeAdvice);
  const surgeries = arr(dx.surgeriesPerformed).length ? dx.surgeriesPerformed : arr(obj(data.otNotes).surgeries);
  const pmh = [];
  arr(history.pastMedicalHistory).forEach((s) => {
    if (typeof s === "string") pmh.push(s.trim());
    else if (Array.isArray(s?.tags)) {
      s.tags.forEach((t) => {
        if (t && t.enable !== "N" && t.enable !== false && str(t.title)) pmh.push(str(t.title));
      });
    } else if (itemName(s)) pmh.push(itemName(s));
  });
  return {
    provisionalDiagnosis: names(dx.provisionalDiagnosis),
    finalDiagnosis: names(dx.finalDiagnosis),
    surgeriesPerformed: arr(surgeries).map(surgeryText).filter(Boolean),
    presentingComplaints: names(history.presentingComplaints),
    pastMedicalHistory: [...new Set(pmh.filter(Boolean))],
    admissionVitals: readVitals(pe.vitals),
    examination: readExam(pe.generalExamination || pe.examination, pe.others),
    courseInHospital: readChronology(course.chronologicalSummary),
    treatmentGiven: names(course.treatmentGiven),
    patientCondition: richText(notes.patientCondition),
    dischargeVitals: readVitals(notes.dischargeVitals || data.vitalsData),
    dischargeMedications: arr(notes.dischargeMedications).map(medRow).filter((m) => m.name),
    diet: names(advice.diet || data.diet),
    physicalActivities: names(advice.physicalActivities || data.physicalActivities),
    warningSigns: richText(advice.warningSigns || data.warningSigns),
    otherAdvice: richText(advice.otherAdvice || data.otherAdvice),
    followUp: readFollowUp(data),
    followUpNotes: richText(
      arr(data.followUpAdditionalNotes).length
        ? data.followUpAdditionalNotes
        : obj(Array.isArray(data.followUp) ? null : data.followUp).additionalNotes || data.additionalNotes,
    ),
  };
};

// ---- review values -> discharge summary data shape ---------------------------------------------
// Same shape the Automated form saves (useDischargeSummaryRequestData) and the
// summary PDF (PDFGenerator, documentType "dischargeSummary") renders. `base` is
// the digitizer output or the previously saved written data: items that came from
// it keep their original records (ids, ICD codes, structured medicines).

const reuse = (baseList, text, toText, build) => {
  const hit = arr(baseList).find((o) => toText(o) === text);
  return hit || build(text);
};

const parseSurgery = (text) => {
  const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(text);
  return m ? { procedureName: [m[1].trim()], surgeryDate: m[2].trim() } : { procedureName: [text], surgeryDate: "" };
};

const parseDuration = (text) => {
  const t = String(text || "").trim();
  const m = /^(\d+)\s*(d|day|days|w|wk|week|weeks|m|month|months|y|year|years)?\b/i.exec(t);
  if (!m) return null;
  const unit = lc(m[2] || "d")[0];
  const type = { d: "day(s)", w: "week(s)", m: "month(s)", y: "year(s)" }[unit] || "day(s)";
  return { tmm_days: Number(m[1]), tmm_duration_type: type };
};

const writeMeds = (meds, baseMeds) =>
  arr(meds)
    .filter((m) => String(m?.name || "").trim())
    .map((m, i) => {
      const baseHit = arr(baseMeds).find((o) => JSON.stringify(medRow(o)) === JSON.stringify(medRow(m)));
      if (baseHit) return baseHit;
      const duration = parseDuration(m.duration);
      const remarks = [m.notes, duration ? "" : m.duration].map((x) => String(x || "").trim()).filter(Boolean);
      return {
        // The PDF medication table collapses rows that share a tmm_id.
        tmm_id: `written-${i + 1}`,
        tmm_medicine_name: m.name.trim(),
        tmm_dosage_unit_name: String(m.dose || "").trim(),
        tmf_block: "",
        tmm_freq_type_name: String(m.frequency || "").trim(),
        ...(duration || { tmm_days: 0, tmm_duration_type: "" }),
        tmm_remarks: remarks.join(". "),
      };
    });

const writeExam = (values) => {
  const general = {};
  const others = [];
  DISCHARGE_EXAM_ITEMS.forEach((label) => {
    const text = String(values?.[label] || "").trim();
    if (!text) return;
    const slot = EXAM_SLOTS[label];
    if (!slot) {
      others.push(`${label}: ${text}`);
      return;
    }
    general[slot] = { title: text, value: EXAM_OPTION_VALUES[lc(text)] || 0, notes: [] };
  });
  return { generalExamination: general, others: others.length ? toRich(others.join("\n")) : [] };
};

export const toDischargeSummaryData = (values = {}, base = null) => {
  const st = obj(base);
  const stDx = obj(st.diagnosisAndSurgery);
  const stHistory = obj(st.patientHistory);
  const stCourse = obj(st.courseInHospital);
  const stNotes = obj(st.dischargeNotes);
  const stAdvice = obj(st.dischargeAdvice);
  const stSurgeries = arr(stDx.surgeriesPerformed).length ? stDx.surgeriesPerformed : arr(obj(st.otNotes).surgeries);
  const dxItem = (text) => ({ name: text, tds_name: text, icd_code: "", notes: "" });
  const exam = writeExam(values.examination);

  // Past medical history: base sections keep their tags (filtered to what is
  // listed); new items go under "Medical Condition".
  const wanted = [...new Set(arr(values.pastMedicalHistory).map((s) => String(s).trim()).filter(Boolean))];
  const pmh = arr(stHistory.pastMedicalHistory)
    .filter((s) => isObj(s) && Array.isArray(s.tags))
    .map((s) => ({ ...s, tags: s.tags.filter((t) => t && t.enable !== "N" && wanted.includes(str(t.title))) }))
    .filter((s) => s.tags.length);
  const have = new Set(pmh.flatMap((s) => s.tags.map((t) => str(t.title))));
  const toAdd = wanted.filter((s) => !have.has(s));
  if (toAdd.length) {
    pmh.push({
      title: "Medical Condition",
      tmmhs_id: 2,
      no_know_history: false,
      tags: toAdd.map((title) => ({ title, since: "", status: "", note: "", enable: "Y" })),
    });
  }

  const fu = obj(values.followUp);
  const fuDate = String(fu.date || "").trim();
  const fuDoctor = String(fu.doctor || "").trim();

  return {
    assessmentId: st.assessmentId || "",
    patientInformation: { ...obj(st.patientInformation) },
    diagnosisAndSurgery: {
      provisionalDiagnosis: arr(values.provisionalDiagnosis).map((t) =>
        reuse(stDx.provisionalDiagnosis, t, itemName, dxItem),
      ),
      finalDiagnosis: arr(values.finalDiagnosis).map((t) => reuse(stDx.finalDiagnosis, t, itemName, dxItem)),
      surgeriesPerformed: arr(values.surgeriesPerformed).map((t) => {
        const hit = arr(stSurgeries).find((s) => surgeryText(s) === t);
        if (!hit) return parseSurgery(t);
        const name = Array.isArray(hit.procedureName) ? hit.procedureName : [str(hit.procedureName)];
        return { ...hit, procedureName: name, surgeryDate: str(hit.surgeryDate || hit.dateOfSurgery) };
      }),
    },
    patientHistory: {
      presentingComplaints: toBulletedRich(values.presentingComplaints),
      pastMedicalHistory: pmh,
      gyneacHistory: {},
      obstetricHistory: {},
    },
    physicalExamination: {
      vitals: writeVitals(values.admissionVitals),
      generalExamination: exam.generalExamination,
      others: exam.others,
    },
    functionalAssessmentTimeOfAdmission: { assessment: {}, others: [] },
    courseInHospital: {
      chronologicalSummary: toRich(values.courseInHospital),
      treatmentGiven: arr(values.treatmentGiven).map((t) =>
        reuse(stCourse.treatmentGiven, t, itemName, (name) => ({ name, givenDate: "", duration: "", notes: "", module: "" })),
      ),
    },
    otNotes: { surgeries: [] },
    dischargeNotes: {
      dischargeVitals: writeVitals(values.dischargeVitals),
      patientCondition: toRich(values.patientCondition),
      dischargeMedications: writeMeds(values.dischargeMedications, stNotes.dischargeMedications),
    },
    crossReferral: [],
    labResults: [],
    dischargeAdvice: {
      diet: arr(values.diet).map((t, i) => reuse(stAdvice.diet, t, itemName, (name) => ({ id: `written-diet-${i}`, name, note: "" }))),
      physicalActivities: arr(values.physicalActivities).map((t, i) =>
        reuse(stAdvice.physicalActivities, t, itemName, (name) => ({ id: `written-activity-${i}`, name, note: "" })),
      ),
      otherAdvice: toRich(values.otherAdvice),
      warningSigns: toRich(values.warningSigns),
      preventiveMeasures: [],
      emergencyContact: [],
    },
    followUpAdditionalNotes: toRich(values.followUpNotes),
    followUp: fuDate || fuDoctor ? [{ date: fuDate, doctor: fuDoctor ? [{ name: fuDoctor }] : [] }] : [],
    preparedBy: null,
    customModules: [],
  };
};

// ---- Prototype sample (dev / demo only, when the AI is unavailable) ----------------------------
export const DISCHARGE_SAMPLE_VALUES = {
  provisionalDiagnosis: ["Community acquired pneumonia"],
  presentingComplaints: ["Fever for 3 days", "Productive cough"],
  treatmentGiven: ["Inj Ceftriaxone 1 g IV BD", "Nebulisation with salbutamol"],
  finalDiagnosis: ["Community acquired pneumonia, resolved", "Type 2 diabetes mellitus"],
  courseInHospital:
    "Admitted with fever and cough. Treated with IV ceftriaxone for 5 days, nebulisation and sugar control. Afebrile from day 3. Chest clear on discharge.",
  patientCondition: "Stable. Afebrile, ambulant, taking orally.",
  dischargeMedications: [
    { name: "Tab Cefuroxime 500 mg", dose: "1 tab", frequency: "1-0-1", duration: "5 days", notes: "After food" },
    { name: "Tab Metformin 500 mg", dose: "1 tab", frequency: "1-0-1", duration: "30 days", notes: "" },
  ],
  diet: ["Diabetic diet"],
  warningSigns: "Fever again, breathlessness, chest pain.",
  followUp: { date: "After 7 days", doctor: "" },
  followUpNotes: "Review in OPD with CBC and chest X-ray.",
};
