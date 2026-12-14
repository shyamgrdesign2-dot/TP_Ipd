const {
  mergeMedicalHistory,
  familyHistoryAnswers,
  allergiesYesNo,
  habitsYesNo,
  vitalsFromAssessment,
  vitalsFromSources,
  unwrapAssessment,
  examYesNoFromAssessment,
  buildClinicalPrefill,
  clinicalPrefillKnownMap,
  mlcYesNo,
} = require("../integration/nhcxClinicalPrefill");

const sampleHistory = [
  {
    title: "Medical Condition ",
    tmmhs_id: 2,
    no_know_history: false,
    tags: [
      { title: "Medical Condition", enable: "Y" },
      { title: "Diabetes mellitus (T-2)", enable: "Y" },
      { title: "Asthma", enable: "N" },
      { title: "Anemia", enable: "Y" },
    ],
  },
  {
    title: "Allergies",
    tmmhs_id: 4,
    no_know_history: false,
    tags: [
      { title: "Nuts", enable: "Y" },
      { title: "Fish", enable: "Y" },
    ],
  },
  {
    title: "Family History",
    tmmhs_id: 3,
    no_know_history: false,
    tags: [
      { title: "Family History", enable: "Y" },
      { title: "Asthma", enable: "Y" },
      { title: "Hypertension", enable: "Y" },
    ],
  },
  {
    title: "Lifestyle",
    tmmhs_id: 1,
    no_know_history: false,
    tags: [
      { title: "Tobacco", enable: "Y" },
      { title: "Diet", enable: "Y" },
      { title: "Smoking", enable: "Y" },
    ],
  },
];

describe("NHCX clinical questionnaire prefill", () => {
  it("merges medical history with primary winning over fallback", () => {
    expect(mergeMedicalHistory(sampleHistory, [{ tmmhs_id: 2, tags: [] }])).toBe(sampleHistory);
    expect(mergeMedicalHistory([], [{ tmmhs_id: 4, tags: [] }])).toEqual([{ tmmhs_id: 4, tags: [] }]);
  });

  it("prefers Admission Assessment vitals over Case Manager", () => {
    const merged = vitalsFromSources(
      { physicalExamination: { vitals: { temperature: "98", pulse: "78", height: "170", weight: "88" } } },
      { vitals: [{ temp: "99", pres: "70", height: "160", weight: "60" }] },
    );
    expect(merged.temperature).toBe("98");
    expect(merged.pulse).toBe("78");
    expect(merged.height).toBe("170");
    expect(merged.weight).toBe("88");
    expect(merged.bmi).toBe("30.45");
  });

  it("falls back to Case Manager vitals when Assessment is empty", () => {
    const merged = vitalsFromSources(
      {},
      { vitals: [{ temp: "99.1", pres: "70", height: "160", weight: "60" }] },
    );
    expect(merged.temperature).toBe("99.1");
    expect(merged.pulse).toBe("70");
    expect(merged.height).toBe("160");
  });

  it("unwraps nested and array assessment API payloads", () => {
    const nested = unwrapAssessment({
      assessment: {
        physicalExamination: { vitals: { temperature: "98", pulse: "78" } },
        time: "2026-10-22T07:46:38.722Z",
      },
      _id: "abc",
    });
    expect(nested.physicalExamination.vitals.pulse).toBe("78");
    const asArray = unwrapAssessment([
      { assessment: { physicalExamination: { vitals: { temperature: "97" } } } },
    ]);
    expect(asArray.physicalExamination.vitals.temperature).toBe("97");
    const bare = unwrapAssessment({
      physicalExamination: { vitals: { pulse: "80" } },
    });
    expect(bare.physicalExamination.vitals.pulse).toBe("80");
  });

  it("exposes admittedOn from IPD admission row", () => {
    const clinical = buildClinicalPrefill({
      admissionRow: { admittedOn: "2026-10-20T09:30:00.000Z", haveMLC: false },
      assessment: {
        physicalExamination: { vitals: { temperature: "98", pulse: "78", height: "170", weight: "88" } },
      },
    });
    expect(clinical.admittedOn).toBe("2026-10-20T09:30:00.000Z");
    expect(clinical.temperature).toBe("98");
    expect(clinical.pulse).toBe("78");
  });

  it("maps family history Self / Family / None and never auto Both", () => {
    const family = familyHistoryAnswers(sampleHistory);
    expect(family.diabetes).toBe("Self");
    expect(family.hypertension).toBe("Family");
    expect(family.asthma).toBe("Family");
    expect(family.cancer).toBe("None");
    expect(family.heart).toBe("None");
  });

  it("maps allergies and habits from medical_history sections", () => {
    expect(allergiesYesNo(sampleHistory)).toBe("Yes");
    expect(habitsYesNo(sampleHistory)).toBe("Yes");
    expect(allergiesYesNo([{ tmmhs_id: 4, no_know_history: true, tags: [] }])).toBe("No");
  });

  it("reads vitals and Present/Absent exam findings from assessment", () => {
    const vitals = vitalsFromAssessment({
      physicalExamination: {
        vitals: { temperature: "98.6", pulse: "72", height: "170", weight: "68" },
        examination: {
          cynosis: { title: "Absent", value: 2 },
          pallor: { title: "Present", value: 1 },
        },
      },
    });
    expect(vitals.temperature).toBe("98.6");
    expect(vitals.pulse).toBe("72");
    expect(vitals.height).toBe("170");
    expect(vitals.weight).toBe("68");
    expect(vitals.bmi).toBe("23.53");
    const exam = examYesNoFromAssessment({
      physicalExamination: {
        examination: {
          cynosis: { title: "Absent", value: 2 },
          pallor: { title: "Present", value: 1 },
        },
      },
    });
    expect(exam.cyanosis).toBe("No");
    expect(exam.pallor).toBe("Yes");
  });

  it("maps MLC from admission row", () => {
    expect(mlcYesNo({ haveMLC: true, mlcno: "12" })).toBe("Yes");
    expect(mlcYesNo({ mlcno: "0" })).toBe("No");
    expect(mlcYesNo({ metadata: { mlcno: "MLC-9" } })).toBe("Yes");
  });

  it("builds a known map that matches payer option strings with leading spaces", () => {
    const clinical = buildClinicalPrefill({
      medicalHistory: sampleHistory,
      assessment: {
        physicalExamination: {
          vitals: { temperature: "99", pulse: "80", height: "160", weight: "60" },
          examination: { cynosis: { value: 2 }, pallor: { value: 1 } },
        },
      },
      admissionRow: { haveMLC: false },
    });
    const questionnaires = [
      {
        id: "100008",
        items: [
          { link_id: "100019", question: "Temperature", type: "string" },
          { link_id: "100024", question: "Cyanosis", type: "choice", options: ["Yes", "No"] },
        ],
      },
      {
        id: "100011",
        items: [
          {
            link_id: "100036",
            question: "Diabetes",
            type: "choice",
            options: ["Self", " Family", " Both Self and Family", " None"],
          },
          {
            link_id: "100042",
            question: "Hypertension",
            type: "choice",
            options: ["Self", " Family", " Both Self and Family", " None"],
          },
        ],
      },
      {
        id: "100010",
        items: [
          { link_id: "100040", question: "Known Allergies", type: "choice", options: ["Yes", "No"] },
          { link_id: "100041", question: "Appetite", type: "choice", options: ["Normal", "Abnormal"] },
          { link_id: "100043", question: "Bowels", type: "choice", options: [" Normal", "Abnormal"] },
          { link_id: "100044", question: "Nutrition", type: "choice", options: ["Normal", "Abnormal"] },
          { link_id: "100045", question: "Diet", type: "choice", options: ["Normal", "Abnormal"] },
          {
            link_id: "100046",
            question: "Malnutrition",
            type: "choice",
            options: ["Yes", "No", "Normal"],
          },
          {
            link_id: "100047",
            question: "Oedema in Feet",
            type: "choice",
            options: ["Yes", "No"],
          },
        ],
      },
      {
        id: "100020",
        items: [
          { link_id: "100076", question: "Medico Legal Case", type: "choice", options: ["Yes", "No"] },
        ],
      },
    ];
    const known = clinicalPrefillKnownMap(questionnaires, clinical);
    expect(known.get("temperature")).toBe("99");
    expect(known.get("cyanosis")).toBe("No");
    expect(known.get("diabetes")).toBe("Self");
    expect(known.get("hypertension")).toBe(" Family");
    expect(known.get("known allergies")).toBe("Yes");
    expect(known.get("medico legal case")).toBe("No");
    expect(known.get("appetite")).toBe("Normal");
    expect(known.get("bowels")).toBe(" Normal");
    expect(known.get("nutrition")).toBe("Normal");
    expect(known.get("diet")).toBe("Normal");
    expect(known.get("malnutrition")).toBe("No");
    expect(known.get("oedema in feet")).toBe("No");
  });

  it("defaults empty General Findings to No when Assessment has no exam values", () => {
    const clinical = buildClinicalPrefill({
      assessment: {
        physicalExamination: {
          vitals: { temperature: "98", pulse: "76" },
          examination: {
            cyanosis: { title: "", notes: [] },
            pallor: { title: "", notes: [] },
          },
        },
      },
    });
    const questionnaires = [
      {
        id: "100008",
        items: [
          { link_id: "1", question: "Cyanosis", type: "choice", options: ["Yes", "No"] },
          { link_id: "2", question: "Pallor", type: "choice", options: ["Yes", "No"] },
          { link_id: "3", question: "Malnutrition", type: "choice", options: ["Yes", "No"] },
          { link_id: "4", question: "Oedema in Feet", type: "choice", options: ["Yes", "No"] },
        ],
      },
    ];
    const known = clinicalPrefillKnownMap(questionnaires, clinical);
    expect(known.get("cyanosis")).toBe("No");
    expect(known.get("pallor")).toBe("No");
    expect(known.get("malnutrition")).toBe("No");
    expect(known.get("oedema in feet")).toBe("No");
  });
});
