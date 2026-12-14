/**
 * Lab results fixtures for the IPD local mock patients (pathology + scan results).
 * Dev-only design-testing data. Every name here is fictional.
 *
 * One source of truth per patient (PANELS) feeds every lab endpoint shape:
 *   - GET  /lab-results/pathology-results/available  (default, non GenX hospitals)
 *   - GET  /lab-results/pathology-results             (tests already added to the discharge summary)
 *   - PUT  /lab-results/pathology-results             (Add to Discharge Summary)
 *   - GET  /docs?category=scan_results(&subCategory)  (scan result cards)
 *   - GET  /genx2/lab-results?uhid&page               (Lab Results workspace tab, every hospital)
 *   - GET  /ictApiProxy/emr/lab/result/list           (Zydus / MAHE pathology)
 *   - GET  /ictApiProxy/emr/serviceorder/radiology/orders (Zydus / MAHE scans)
 *
 * Units never contain digits or spaces on purpose: the pathology grid joins "value unit" and
 * strips every non-digit to flag a value, so "10^3/uL" would corrupt the number.
 */
import { MOCK_PATIENTS, at, mockId } from "./common";

/** Fictional lab and radiology staff of the demo hospital. */
export const LAB_STAFF = Object.freeze({
  pathologist: "Dr. Shalini Gokhale, MD (Pathology)",
  microbiologist: "Dr. Ramesh Iyengar, MD (Microbiology)",
  biochemist: "Dr. Nandini Rao, MD (Biochemistry)",
  radiologist: "Dr. Pooja Deshpande, MD (Radiodiagnosis)",
  labTech: "Ms. Snehal Patil",
  radTech: "Mr. Rahul Jadhav",
  ecgTech: "Mr. Ajay Shinde",
});

const DEPT = {
  haem: "Haematology",
  bio: "Biochemistry",
  micro: "Microbiology",
  sero: "Serology and Immunology",
  histo: "Histopathology",
  bb: "Blood Bank",
};

/* ------------------------------------------------------------------------------------------
 * Panels. runs[i] lines up with every param.values[i] (null = test not done on that run).
 * numeric panels feed the pathology grid; text panels only appear as LIS reports.
 * ---------------------------------------------------------------------------------------- */

const run = (day, collected, reported, certifiedDay = day) => ({ day, collected, reported, certifiedDay });

const PANELS = {
  stylus: [
    {
      code: "LAB-LFT",
      name: "Liver Function Test",
      department: DEPT.bio,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [
        run("2026-12-01", "10:10 AM", "1:05 PM"),
        run("2026-12-03", "6:30 AM", "10:20 AM"),
        run("2026-12-05", "6:30 AM", "10:30 AM"),
        run("2026-12-07", "6:30 AM", "10:10 AM"),
      ],
      params: [
        { name: "Total Bilirubin", unit: "mg/dL", min: 0.3, max: 1.2, method: "Diazo", values: [4.8, 3.1, 1.9, 1.1] },
        { name: "Direct Bilirubin", unit: "mg/dL", min: 0.0, max: 0.3, method: "Diazo", values: [3.6, 2.2, 1.2, 0.4] },
        { name: "Indirect Bilirubin", unit: "mg/dL", min: 0.2, max: 0.9, method: "Calculated", values: [1.2, 0.9, 0.7, 0.7] },
        { name: "SGOT (AST)", unit: "U/L", min: 5, max: 40, method: "IFCC without P5P", values: [142, 88, 52, 34] },
        { name: "SGPT (ALT)", unit: "U/L", min: 7, max: 56, method: "IFCC without P5P", values: [168, 104, 61, 42] },
        { name: "Alkaline Phosphatase", unit: "U/L", min: 44, max: 147, method: "IFCC AMP buffer", values: [486, 362, 228, 156] },
        { name: "Gamma GT", unit: "U/L", min: 8, max: 61, method: "IFCC", values: [412, 298, 184, 96] },
        { name: "Total Protein", unit: "g/dL", min: 6.4, max: 8.3, method: "Biuret", values: [6.9, 6.6, 6.5, 6.8] },
        { name: "Albumin", unit: "g/dL", min: 3.5, max: 5.2, method: "BCG", values: [3.6, 3.4, 3.4, 3.7] },
      ],
    },
    {
      code: "LAB-CBC",
      name: "Complete Blood Count",
      department: DEPT.haem,
      specimen: "Whole Blood (EDTA)",
      signatory: LAB_STAFF.pathologist,
      numeric: true,
      runs: [
        run("2026-12-01", "10:10 AM", "12:40 PM"),
        run("2026-12-03", "6:30 AM", "9:45 AM"),
        run("2026-12-05", "6:30 AM", "9:50 AM"),
      ],
      params: [
        { name: "Haemoglobin", unit: "g/dL", min: 13.0, max: 17.0, method: "Cyanide-free SLS", values: [13.4, 12.8, 12.6] },
        { name: "Total Leucocyte Count", unit: "cells/cumm", min: 4000, max: 11000, method: "Flow cytometry", values: [16800, 12400, 8900] },
        { name: "Neutrophils", unit: "%", min: 40, max: 75, method: "Flow cytometry", values: [84, 78, 68] },
        { name: "Lymphocytes", unit: "%", min: 20, max: 40, method: "Flow cytometry", values: [11, 16, 24] },
        { name: "Platelet Count", unit: "lakhs/cumm", min: 1.5, max: 4.1, method: "Impedance", values: [2.48, 2.36, 2.62] },
        { name: "Haematocrit (PCV)", unit: "%", min: 40, max: 50, method: "Calculated", values: [40.2, 38.6, 38.1] },
        { name: "ESR", unit: "mm/hr", min: 0, max: 20, method: "Westergren", values: [42, null, 24] },
      ],
    },
    {
      code: "LAB-CRP",
      name: "C-Reactive Protein (Quantitative)",
      department: DEPT.sero,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [
        run("2026-12-01", "10:10 AM", "12:55 PM"),
        run("2026-12-03", "6:30 AM", "10:05 AM"),
        run("2026-12-05", "6:30 AM", "10:15 AM"),
      ],
      params: [{ name: "C-Reactive Protein", unit: "mg/L", min: 0, max: 5, method: "Immunoturbidimetry", values: [86, 38, 12] }],
    },
    {
      code: "LAB-AMYLIP",
      name: "Serum Amylase and Lipase",
      department: DEPT.bio,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [run("2026-12-02", "8:30 PM", "9:25 PM"), run("2026-12-03", "6:30 AM", "10:20 AM")],
      params: [
        { name: "Serum Amylase", unit: "U/L", min: 28, max: 100, method: "Enzymatic CNPG3", values: [186, 92] },
        { name: "Serum Lipase", unit: "U/L", min: 13, max: 60, method: "Colorimetric", values: [142, 54] },
      ],
    },
    {
      code: "LAB-RFT",
      name: "Renal Function Test",
      department: DEPT.bio,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [run("2026-12-01", "10:10 AM", "1:05 PM"), run("2026-12-05", "6:30 AM", "10:30 AM")],
      params: [
        { name: "Blood Urea", unit: "mg/dL", min: 17, max: 43, method: "Urease GLDH", values: [38, 31] },
        { name: "Serum Creatinine", unit: "mg/dL", min: 0.7, max: 1.3, method: "Modified Jaffe", values: [1.1, 0.9] },
        { name: "Sodium", unit: "mmol/L", min: 136, max: 145, method: "ISE indirect", values: [134, 138] },
        { name: "Potassium", unit: "mmol/L", min: 3.5, max: 5.1, method: "ISE indirect", values: [4.1, 4.3] },
        { name: "Chloride", unit: "mmol/L", min: 98, max: 107, method: "ISE indirect", values: [99, 102] },
      ],
    },
    {
      code: "LAB-HBA1C",
      name: "Glycated Haemoglobin (HbA1c)",
      department: DEPT.bio,
      specimen: "Whole Blood (EDTA)",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [run("2026-12-01", "10:10 AM", "3:30 PM")],
      params: [
        { name: "HbA1c", unit: "%", min: 4.0, max: 5.6, method: "HPLC", values: [8.1] },
        { name: "Estimated Average Glucose", unit: "mg/dL", min: 68, max: 114, method: "Calculated", values: [186] },
      ],
    },
    {
      code: "LAB-BSFPP",
      name: "Blood Sugar Fasting and Post Prandial",
      department: DEPT.bio,
      specimen: "Fluoride Plasma",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [
        run("2026-12-02", "6:30 AM", "12:15 PM"),
        run("2026-12-04", "6:00 AM", "7:10 AM"),
        run("2026-12-06", "6:30 AM", "12:20 PM"),
      ],
      params: [
        { name: "Fasting Blood Sugar", unit: "mg/dL", min: 70, max: 100, method: "Hexokinase", values: [168, 142, 126] },
        { name: "Post Prandial Blood Sugar", unit: "mg/dL", min: 70, max: 140, method: "Hexokinase", values: [236, null, 172] },
      ],
    },
    {
      code: "LAB-COAG",
      name: "Coagulation Profile",
      department: DEPT.haem,
      specimen: "Citrated Plasma",
      signatory: LAB_STAFF.pathologist,
      numeric: true,
      runs: [run("2026-12-01", "10:10 AM", "12:30 PM"), run("2026-12-03", "6:30 AM", "9:45 AM")],
      params: [
        { name: "Prothrombin Time", unit: "sec", min: 11.0, max: 13.5, method: "Clotting (optical)", values: [13.2, 12.8] },
        { name: "INR", unit: "ratio", min: 0.8, max: 1.2, method: "Calculated", values: [1.1, 1.04] },
        { name: "aPTT", unit: "sec", min: 25, max: 35, method: "Clotting (optical)", values: [31, 30] },
      ],
    },
    {
      code: "LAB-BGRP",
      name: "Blood Grouping and Rh Typing",
      department: DEPT.bb,
      specimen: "Whole Blood (EDTA)",
      signatory: LAB_STAFF.pathologist,
      numeric: false,
      runs: [run("2026-12-01", "10:10 AM", "11:40 AM")],
      params: [
        { name: "ABO Group", unit: "", range: "", method: "Column agglutination", values: ["B"] },
        { name: "Rh (D) Type", unit: "", range: "", method: "Column agglutination", values: ["Positive"] },
      ],
    },
    {
      code: "LAB-VIRAL",
      name: "Viral Markers (Pre-procedure)",
      department: DEPT.sero,
      specimen: "Serum",
      signatory: LAB_STAFF.microbiologist,
      numeric: false,
      runs: [run("2026-12-01", "10:10 AM", "4:10 PM")],
      params: [
        { name: "HBsAg", unit: "", range: "Non-reactive", method: "CLIA", values: ["Non-reactive"] },
        { name: "Anti-HCV", unit: "", range: "Non-reactive", method: "CLIA", values: ["Non-reactive"] },
        { name: "HIV I and II Antibody", unit: "", range: "Non-reactive", method: "CLIA", values: ["Non-reactive"] },
      ],
    },
    {
      code: "LAB-HPE",
      name: "Histopathology: Gallbladder",
      department: DEPT.histo,
      specimen: "Gallbladder (laparoscopic cholecystectomy)",
      signatory: LAB_STAFF.pathologist,
      numeric: false,
      runs: [run("2026-12-04", "11:30 AM", "11:00 AM", "2026-12-07")],
      params: [
        { name: "Gross", unit: "", range: "", method: "Gross examination", values: ["Gallbladder 8.5 x 3.0 cm, wall thickness 5 mm, six mixed calculi, largest 1.4 cm"] },
        { name: "Microscopy", unit: "", range: "", method: "H and E", values: ["Mucosal ulceration, transmural neutrophilic infiltrate, Rokitansky-Aschoff sinuses and mural fibrosis"] },
        { name: "Impression", unit: "", range: "", method: "H and E", values: ["Acute on chronic calculous cholecystitis. No dysplasia or malignancy."] },
      ],
    },
  ],
  typed: [
    {
      code: "LAB-INFL",
      name: "Inflammatory Markers",
      department: DEPT.sero,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [
        run("2026-11-30", "7:05 PM", "10:10 PM"),
        run("2026-12-02", "6:30 AM", "10:40 AM"),
        run("2026-12-04", "6:30 AM", "10:30 AM"),
        run("2026-12-06", "6:30 AM", "10:25 AM"),
      ],
      params: [
        { name: "C-Reactive Protein", unit: "mg/L", min: 0, max: 5, method: "Immunoturbidimetry", values: [168, 112, 54, 18] },
        { name: "Procalcitonin", unit: "ng/mL", min: 0, max: 0.5, method: "ECLIA", values: [4.2, 2.1, 0.8, 0.3] },
      ],
    },
    {
      code: "LAB-CBC",
      name: "Complete Blood Count",
      department: DEPT.haem,
      specimen: "Whole Blood (EDTA)",
      signatory: LAB_STAFF.pathologist,
      numeric: true,
      runs: [
        run("2026-11-30", "7:05 PM", "9:20 PM"),
        run("2026-12-02", "6:30 AM", "9:40 AM"),
        run("2026-12-04", "6:30 AM", "9:45 AM"),
        run("2026-12-06", "6:30 AM", "9:50 AM"),
      ],
      params: [
        { name: "Haemoglobin", unit: "g/dL", min: 12.0, max: 15.5, method: "Cyanide-free SLS", values: [10.6, 10.1, 9.8, 10.4] },
        { name: "Total Leucocyte Count", unit: "cells/cumm", min: 4000, max: 11000, method: "Flow cytometry", values: [18900, 14600, 11200, 8600] },
        { name: "Neutrophils", unit: "%", min: 40, max: 75, method: "Flow cytometry", values: [86, 81, 74, 68] },
        { name: "Lymphocytes", unit: "%", min: 20, max: 40, method: "Flow cytometry", values: [9, 13, 19, 24] },
        { name: "Platelet Count", unit: "lakhs/cumm", min: 1.5, max: 4.1, method: "Impedance", values: [4.6, 4.2, 3.6, 3.1] },
        { name: "ESR", unit: "mm/hr", min: 0, max: 30, method: "Westergren", values: [88, null, 64, 46] },
      ],
    },
    {
      code: "LAB-RBS",
      name: "Random Blood Sugar",
      department: DEPT.bio,
      specimen: "Fluoride Plasma",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [
        run("2026-11-30", "6:40 PM", "7:20 PM"),
        run("2026-12-01", "8:00 AM", "8:40 AM"),
        run("2026-12-02", "8:00 AM", "8:35 AM"),
        run("2026-12-03", "8:00 AM", "8:40 AM"),
        run("2026-12-04", "8:00 AM", "8:30 AM"),
        run("2026-12-05", "6:00 AM", "6:40 AM"),
        run("2026-12-06", "8:00 AM", "8:35 AM"),
        run("2026-12-07", "8:00 AM", "8:30 AM"),
      ],
      params: [{ name: "Random Blood Sugar", unit: "mg/dL", min: 70, max: 140, method: "Hexokinase", values: [386, 298, 244, 212, 186, 172, 158, 148] }],
    },
    {
      code: "LAB-HBA1C",
      name: "Glycated Haemoglobin (HbA1c)",
      department: DEPT.bio,
      specimen: "Whole Blood (EDTA)",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [run("2026-11-30", "7:05 PM", "11:30 AM", "2026-12-01")],
      params: [
        { name: "HbA1c", unit: "%", min: 4.0, max: 5.6, method: "HPLC", values: [10.4] },
        { name: "Estimated Average Glucose", unit: "mg/dL", min: 68, max: 114, method: "Calculated", values: [252] },
      ],
    },
    {
      code: "LAB-RFT",
      name: "Renal Function Test",
      department: DEPT.bio,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [
        run("2026-11-30", "7:05 PM", "9:45 PM"),
        run("2026-12-02", "6:30 AM", "10:10 AM"),
        run("2026-12-05", "6:00 AM", "8:20 AM"),
      ],
      params: [
        { name: "Blood Urea", unit: "mg/dL", min: 17, max: 43, method: "Urease GLDH", values: [52, 44, 36] },
        { name: "Serum Creatinine", unit: "mg/dL", min: 0.6, max: 1.1, method: "Modified Jaffe", values: [1.4, 1.2, 1.0] },
        { name: "Sodium", unit: "mmol/L", min: 136, max: 145, method: "ISE indirect", values: [131, 134, 137] },
        { name: "Potassium", unit: "mmol/L", min: 3.5, max: 5.1, method: "ISE indirect", values: [5.3, 4.8, 4.4] },
        { name: "Chloride", unit: "mmol/L", min: 98, max: 107, method: "ISE indirect", values: [96, 100, 103] },
      ],
    },
    {
      code: "LAB-THY",
      name: "Thyroid Profile",
      department: DEPT.bio,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [run("2026-12-01", "6:30 AM", "2:10 PM")],
      params: [
        { name: "TSH", unit: "uIU/mL", min: 0.27, max: 4.2, method: "ECLIA", values: [6.8] },
        { name: "Free T4", unit: "ng/dL", min: 0.93, max: 1.7, method: "ECLIA", values: [1.02] },
      ],
    },
    {
      code: "LAB-PROT",
      name: "Serum Proteins",
      department: DEPT.bio,
      specimen: "Serum",
      signatory: LAB_STAFF.biochemist,
      numeric: true,
      runs: [run("2026-11-30", "7:05 PM", "9:45 PM"), run("2026-12-04", "6:30 AM", "10:30 AM")],
      params: [
        { name: "Total Protein", unit: "g/dL", min: 6.4, max: 8.3, method: "Biuret", values: [6.1, 6.4] },
        { name: "Albumin", unit: "g/dL", min: 3.5, max: 5.2, method: "BCG", values: [2.9, 3.1] },
      ],
    },
    {
      code: "LAB-COAG",
      name: "Coagulation Profile",
      department: DEPT.haem,
      specimen: "Citrated Plasma",
      signatory: LAB_STAFF.pathologist,
      numeric: true,
      runs: [run("2026-11-30", "7:05 PM", "9:10 PM"), run("2026-12-04", "6:30 AM", "9:40 AM")],
      params: [
        { name: "Prothrombin Time", unit: "sec", min: 11.0, max: 13.5, method: "Clotting (optical)", values: [13.8, 13.1] },
        { name: "INR", unit: "ratio", min: 0.8, max: 1.2, method: "Calculated", values: [1.18, 1.08] },
        { name: "aPTT", unit: "sec", min: 25, max: 35, method: "Clotting (optical)", values: [33, 31] },
      ],
    },
    {
      code: "LAB-PUSCS",
      name: "Pus Culture and Sensitivity",
      department: DEPT.micro,
      specimen: "Pus from plantar abscess, left foot (intra-operative)",
      signatory: LAB_STAFF.microbiologist,
      numeric: false,
      runs: [run("2026-12-01", "10:40 AM", "4:30 PM", "2026-12-03")],
      params: [
        { name: "Gram Stain", unit: "", range: "", method: "Microscopy", values: ["Gram-positive cocci in clusters, plenty of pus cells"] },
        { name: "Organism Isolated", unit: "", range: "No growth", method: "VITEK 2", values: ["Staphylococcus aureus (MSSA), heavy growth"], flags: ["A"] },
        { name: "Linezolid", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Sensitive"] },
        { name: "Clindamycin", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Sensitive"] },
        { name: "Cotrimoxazole", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Sensitive"] },
        { name: "Doxycycline", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Sensitive"] },
        { name: "Vancomycin", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Sensitive"] },
        { name: "Ciprofloxacin", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Resistant"], flags: ["R"] },
        { name: "Erythromycin", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Resistant"], flags: ["R"] },
        { name: "Penicillin", unit: "", range: "", method: "VITEK 2 (MIC)", values: ["Resistant"], flags: ["R"] },
      ],
    },
    {
      code: "LAB-BLCS",
      name: "Blood Culture (Aerobic)",
      department: DEPT.micro,
      specimen: "Blood (aerobic bottle)",
      signatory: LAB_STAFF.microbiologist,
      numeric: false,
      runs: [run("2026-11-30", "7:05 PM", "7:30 PM", "2026-12-02")],
      params: [{ name: "Culture Result", unit: "", range: "No growth", method: "BacT/ALERT", values: ["No growth after 48 hours of incubation"] }],
    },
    {
      code: "LAB-BGRP",
      name: "Blood Grouping and Rh Typing",
      department: DEPT.bb,
      specimen: "Whole Blood (EDTA)",
      signatory: LAB_STAFF.pathologist,
      numeric: false,
      runs: [run("2026-11-30", "7:05 PM", "8:30 PM")],
      params: [
        { name: "ABO Group", unit: "", range: "", method: "Column agglutination", values: ["O"] },
        { name: "Rh (D) Type", unit: "", range: "", method: "Column agglutination", values: ["Positive"] },
      ],
    },
    {
      code: "LAB-VIRAL",
      name: "Viral Markers (Pre-operative)",
      department: DEPT.sero,
      specimen: "Serum",
      signatory: LAB_STAFF.microbiologist,
      numeric: false,
      runs: [run("2026-11-30", "7:05 PM", "11:50 PM")],
      params: [
        { name: "HBsAg", unit: "", range: "Non-reactive", method: "CLIA", values: ["Non-reactive"] },
        { name: "Anti-HCV", unit: "", range: "Non-reactive", method: "CLIA", values: ["Non-reactive"] },
        { name: "HIV I and II Antibody", unit: "", range: "Non-reactive", method: "CLIA", values: ["Non-reactive"] },
      ],
    },
  ],
};

/* ------------------------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------------------- */

const patientOf = (patientKey) => MOCK_PATIENTS[patientKey] || MOCK_PATIENTS.stylus;
const panelsOf = (patientKey) => PANELS[patientKey] || PANELS.stylus;
const numericPanels = (patientKey) => panelsOf(patientKey).filter((panel) => panel.numeric);

/** "2026-12-01" to "01-12-2026" (GenX / Zydus certifiedDate format). */
const toDmy = (day) => {
  const [y, m, d] = day.split("-");
  return `${d}-${m}-${y}`;
};

const rangeLabel = (param) =>
  param.range !== undefined ? param.range : `${param.min} - ${param.max}`;

const flagOf = (param, index) => {
  if (param.flags) return param.flags[index] || param.flags[0] || "";
  const value = param.values[index];
  if (typeof value !== "number") return "";
  if (value > param.max) return "H";
  if (value < param.min) return "L";
  return "";
};

/** Sample id from patient, panel and run, e.g. "SMP-DEMO1-1201-LFT". */
const sampleIdOf = (patientKey, panel, runItem) =>
  `SMP-DEMO${patientKey === "typed" ? 2 : 1}-${runItem.day.slice(5).replace("-", "")}-${panel.code.replace("LAB-", "")}`;

const inRange = (day, start, end) => (!start || day >= start) && (!end || day <= end);

/** Base64 of UTF-8 text, browser or node. */
const toBase64 = (text) => {
  if (typeof btoa === "function" && typeof TextEncoder !== "undefined") {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary);
  }
  return Buffer.from(text, "utf-8").toString("base64");
};

/** Absolute URL for a public mock asset, built lazily (guarded for non-browser runs). */
export const mockDocUrl = (name, absolute = false) => {
  const path = `/ipd-mock/docs/${name}.png`;
  if (!absolute) return path;
  const origin = typeof window !== "undefined" && window.location ? window.location.origin : "";
  return `${origin}${path}`;
};

/* ------------------------------------------------------------------------------------------
 * GET /lab-results/pathology-results/available
 * Response body: { success, message, data: { labParams, testDates } } (the thunk returns body.data).
 * ---------------------------------------------------------------------------------------- */

const ALL_DAYS = (patientKey) =>
  Array.from(
    new Set(numericPanels(patientKey).flatMap((panel) => panel.runs.map((r) => r.day)))
  ).sort();

/** Index-suffixed name the legacy grid sends back on PUT ("Liver Function Test 0"). */
const uiReportName = (patientKey, panel) =>
  `${panel.name} ${numericPanels(patientKey).indexOf(panel)}`;

const isTestInState = (state, patientKey, panel, testName) =>
  (Array.isArray(state) ? state : []).some((report) => {
    const name = String(report?.reportName || "").trim();
    if (name !== panel.name && name !== uiReportName(patientKey, panel)) return false;
    return (report?.tests || []).some(
      (t) => String(t?.testName || "").trim().toLowerCase() === testName.toLowerCase()
    );
  });

const apiValues = (panel, param, start, end) => {
  const values = {};
  panel.runs.forEach((runItem, i) => {
    const value = param.values[i];
    if (value === null || value === undefined) return;
    if (!inRange(runItem.day, start, end)) return;
    values[runItem.day] = { value, unit: param.unit };
  });
  return values;
};

/**
 * Available pathology tests for the grid.
 * Options mirror the query: search (test or report name), selected ("true" = only tests already
 * added to the discharge summary), filterStartDate / filterEndDate (YYYY-MM-DD, inclusive).
 * addedState: the adapter's current discharge-summary selection (labParams array) so each test
 * carries the right `selected` flag; defaults to the seed.
 */
export const buildPathologyAvailable = (
  patientKey,
  { search, selected, filterStartDate, filterEndDate, addedState } = {}
) => {
  const state = addedState || seedSelection(patientKey);
  const term = String(search || "").trim().toLowerCase();
  const onlySelected = selected === true || selected === "true";

  const labParams = numericPanels(patientKey)
    .map((panel) => {
      const panelMatches = !term || panel.name.toLowerCase().includes(term);
      const tests = panel.params
        .map((param) => ({
          testName: param.name,
          values: apiValues(panel, param, filterStartDate, filterEndDate),
          refRange: { min: param.min, max: param.max },
          unit: param.unit,
          method: param.method,
          selected: isTestInState(state, patientKey, panel, param.name),
        }))
        .filter((test) => Object.keys(test.values).length > 0)
        .filter((test) => panelMatches || test.testName.toLowerCase().includes(term))
        .filter((test) => !onlySelected || test.selected);
      return {
        reportName: panel.name,
        reportCode: panel.code,
        department: panel.department,
        testCount: tests.length,
        tests,
      };
    })
    .filter((report) => report.testCount > 0);

  const testDates = ALL_DAYS(patientKey).filter((day) =>
    labParams.some((report) => report.tests.some((test) => test.values[day]))
  );

  return {
    success: true,
    message: "Pathology results fetched successfully",
    data: { labParams, testDates },
  };
};

/* ------------------------------------------------------------------------------------------
 * GET /lab-results/pathology-results  (tests already in the discharge summary)
 * Response body: { success, message, labParams } (the thunk returns body.labParams).
 * PUT /lab-results/pathology-results  body: labParams array (see applyPathologySelection).
 * ---------------------------------------------------------------------------------------- */

const SEED_SELECTION = {
  stylus: [
    { code: "LAB-LFT", tests: ["Total Bilirubin", "Direct Bilirubin", "SGOT (AST)", "SGPT (ALT)", "Alkaline Phosphatase", "Gamma GT"] },
    { code: "LAB-CBC", tests: ["Haemoglobin", "Total Leucocyte Count"] },
    { code: "LAB-AMYLIP", tests: ["Serum Amylase", "Serum Lipase"] },
    { code: "LAB-HBA1C", tests: ["HbA1c"] },
  ],
  typed: [
    { code: "LAB-INFL", tests: ["C-Reactive Protein", "Procalcitonin"] },
    { code: "LAB-CBC", tests: ["Haemoglobin", "Total Leucocyte Count"] },
    { code: "LAB-HBA1C", tests: ["HbA1c"] },
    { code: "LAB-RFT", tests: ["Serum Creatinine", "Potassium"] },
  ],
};

/** Seed discharge-summary selection as the PUT body shape (index-suffixed report names). */
export const seedSelection = (patientKey) => {
  const seed = SEED_SELECTION[patientKey] || SEED_SELECTION.stylus;
  return seed
    .map(({ code, tests }) => {
      const panel = numericPanels(patientKey).find((p) => p.code === code);
      if (!panel) return null;
      const picked = panel.params.filter((param) => tests.includes(param.name));
      return {
        reportName: uiReportName(patientKey, panel),
        testCount: picked.length,
        tests: picked.map((param) => ({
          testName: param.name,
          values: apiValues(panel, param),
          refRange: { min: param.min, max: param.max },
          selected: true,
        })),
      };
    })
    .filter(Boolean);
};

/** Tests added to the discharge summary. Pass the adapter state to reflect later PUTs. */
export const buildPathologySelected = (patientKey, state) => ({
  success: true,
  message: "Discharge summary lab results fetched successfully",
  labParams: Array.isArray(state) ? state : seedSelection(patientKey),
});

/**
 * PUT /lab-results/pathology-results. body is the array the grid sends
 * ([{ reportName, testCount, tests: [{ testName, values, refRange, selected }] }]).
 * The real API replaces the stored selection; merging is not needed (the grid always sends the
 * full current selection). Returns the next state and the response body.
 */
export const applyPathologySelection = (state, body) => {
  let parsed = body;
  if (typeof body === "string") {
    try {
      parsed = JSON.parse(body);
    } catch (e) {
      parsed = [];
    }
  }
  const next = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : state || [];
  return {
    state: next,
    response: {
      success: true,
      message: "Lab results added to discharge summary",
      labParams: next,
    },
  };
};

/* ------------------------------------------------------------------------------------------
 * GET /docs?category=scan_results(&subCategory)(&filterStartDate&filterEndDate)
 * Response body: a bare array of doc rows (mapDefaultScanResults maps it directly).
 * subCategory ids follow IPD.SCAN_RESULTS_CATEGORIES: ct_scan, mri, x_ray, ultrasound.
 * ECG uses "ecg" so it only shows under All, as an unclassified upload would.
 * ---------------------------------------------------------------------------------------- */

const SCANS = {
  stylus: [
    {
      n: 1, subCategory: "ecg", day: "2026-12-01", clock: "10:05 AM", asset: "stylus-ecg-12-lead-2026-12-01",
      name: "ECG 12 Lead", by: LAB_STAFF.ecgTech,
      impression: "Normal sinus rhythm, rate 84 per minute. No ST-T changes.",
    },
    {
      n: 2, subCategory: "ultrasound", day: "2026-12-01", clock: "11:20 AM", asset: "stylus-usg-abdomen-2026-12-01",
      name: "USG Abdomen and Pelvis", by: LAB_STAFF.radiologist,
      impression: "Distended gallbladder with multiple calculi (largest 14 mm), wall thickening 5 mm, pericholecystic fluid, sonographic Murphy sign positive. CBD dilated to 10 mm with echogenic focus in distal CBD.",
    },
    {
      n: 3, subCategory: "x_ray", day: "2026-12-01", clock: "12:10 PM", asset: "stylus-chest-xray-pa-2026-12-01",
      name: "X-Ray Chest PA View", by: LAB_STAFF.radiologist,
      impression: "Clear lung fields. Normal cardiac silhouette. No free gas under the diaphragm.",
    },
    {
      n: 4, subCategory: "mri", day: "2026-12-01", clock: "5:40 PM", asset: "stylus-mrcp-2026-12-01",
      name: "MRCP", by: LAB_STAFF.radiologist,
      impression: "Two calculi (8 mm and 6 mm) in distal CBD with CBD dilatation of 10 mm and mild intrahepatic biliary radicle dilatation. Cholelithiasis with acute cholecystitis. Pancreatic duct normal.",
    },
    {
      n: 5, subCategory: "ultrasound", day: "2026-12-02", clock: "10:30 AM", asset: "stylus-2d-echo-2026-12-02",
      name: "2D Echocardiography", by: "Dr. Nikhil Varma",
      impression: "LVEF 58 percent. Grade 1 LV diastolic dysfunction. No regional wall motion abnormality. No pericardial effusion.",
    },
    {
      n: 6, subCategory: "x_ray", day: "2026-12-02", clock: "3:10 PM", asset: "stylus-ercp-cholangiogram-2026-12-02",
      name: "ERCP Cholangiogram (Fluoroscopy)", by: LAB_STAFF.radiologist,
      impression: "Filling defects in distal CBD cleared after balloon sweep. 10 Fr x 7 cm plastic biliary stent in situ. Free contrast drainage into duodenum.",
    },
  ],
  typed: [
    {
      n: 1, subCategory: "ecg", day: "2026-11-30", clock: "7:20 PM", asset: "typed-ecg-12-lead-2026-11-30",
      name: "ECG 12 Lead", by: LAB_STAFF.ecgTech,
      impression: "Sinus rhythm, rate 92 per minute. QTc 428 ms. No acute ST-T changes.",
    },
    {
      n: 2, subCategory: "x_ray", day: "2026-11-30", clock: "8:00 PM", asset: "typed-chest-xray-pa-2026-11-30",
      name: "X-Ray Chest PA View", by: LAB_STAFF.radiologist,
      impression: "Clear lung fields. Cardiothoracic ratio normal. No active lesion.",
    },
    {
      n: 3, subCategory: "x_ray", day: "2026-11-30", clock: "8:10 PM", asset: "typed-xray-left-foot-2026-11-30",
      name: "X-Ray Left Foot AP and Oblique", by: LAB_STAFF.radiologist,
      impression: "Plantar soft tissue swelling over the first and second metatarsal heads. No cortical erosion, periosteal reaction or soft tissue gas. No radiological evidence of osteomyelitis.",
    },
    {
      n: 4, subCategory: "ultrasound", day: "2026-11-30", clock: "9:00 PM", asset: "typed-usg-left-foot-2026-11-30",
      name: "USG Left Foot (Soft Tissue)", by: LAB_STAFF.radiologist,
      impression: "Thick-walled collection of 3.2 x 2.1 x 1.8 cm (about 6 mL) in the plantar subcutaneous plane of the forefoot, suggestive of abscess.",
    },
    {
      n: 5, subCategory: "ultrasound", day: "2026-12-01", clock: "10:15 AM", asset: "typed-arterial-doppler-left-lower-limb-2026-12-01",
      name: "Arterial Doppler Left Lower Limb", by: LAB_STAFF.radiologist,
      impression: "Triphasic flow in common femoral, superficial femoral and popliteal arteries. Biphasic flow in anterior and posterior tibial arteries with medial calcification. No haemodynamically significant stenosis. ABI 0.92.",
    },
  ],
};

const scanRow = (patientKey, scan) => {
  const patient = patientOf(patientKey);
  const iso = at(scan.day, scan.clock);
  return {
    _id: mockId("scan", patientKey, scan.n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    category: "scan_results",
    createdAt: iso,
    updatedAt: iso,
    uploadedBy: { name: scan.by },
    docs: {
      category: "scan_results",
      subCategory: scan.subCategory,
      name: scan.name,
      filename: `${scan.name}.png`,
      fileUrl: mockDocUrl(scan.asset),
      thubmnailFileUrl: mockDocUrl(scan.asset),
      mimeType: "image/png",
      date: iso,
      notes: `Impression: ${scan.impression} Reported by ${scan.by}.`,
    },
  };
};

/** Scan result rows, newest first, filtered like the server (subCategory and date range). */
export const buildScanResults = (patientKey, { subCategory, filterStartDate, filterEndDate } = {}) => {
  const wanted = subCategory && subCategory !== "all" && subCategory !== "null" ? subCategory : null;
  return (SCANS[patientKey] || SCANS.stylus)
    .filter((scan) => !wanted || scan.subCategory === wanted)
    .filter((scan) => inRange(scan.day, filterStartDate, filterEndDate))
    .map((scan) => scanRow(patientKey, scan))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
};

/* ------------------------------------------------------------------------------------------
 * GET /genx2/lab-results?uhid&page  (Lab Results workspace tab, legacy GenxLabResults and v2)
 * Response body: { data, page, totalPages, size, totalElements }.
 * print.contentBase64 is base64 of the UTF-8 JSON report labReportPdf.jsx renders to a PDF.
 * ---------------------------------------------------------------------------------------- */

export const GENX2_PAGE_SIZE = 8;

const genxReports = (patientKey) => {
  const patient = patientOf(patientKey);
  const items = [];
  panelsOf(patientKey).forEach((panel) => {
    panel.runs.forEach((runItem, runIndex) => {
      const investigations = panel.params
        .map((param) => {
          const value = param.values[runIndex];
          if (value === null || value === undefined) return null;
          return {
            parameter: param.name,
            resultValue: String(value),
            resultFlag: flagOf(param, runIndex),
            resultUnit: param.unit,
            resultRange: rangeLabel(param),
            resultMethod: param.method,
          };
        })
        .filter(Boolean);
      const collectedAt = at(runItem.day, runItem.collected);
      const certifiedAt = at(runItem.certifiedDay, runItem.reported);
      items.push({ panel, runItem, investigations, collectedAt, certifiedAt, patient });
    });
  });
  items.sort((a, b) => (a.certifiedAt < b.certifiedAt ? 1 : -1));
  return items.map((item, i) => {
    const sampleId = sampleIdOf(patientKey, item.panel, item.runItem);
    const accession = `ACC-${sampleId.replace("SMP-", "")}`;
    const report = {
      patient: {
        name: item.patient.name,
        uhid: item.patient.uhid,
        ageLabel: `${item.patient.age} Y`,
        gender: item.patient.gender,
      },
      specimen: {
        specimenName: item.panel.specimen,
        collectedAt: item.collectedAt,
        reportedAt: item.certifiedAt,
      },
      verification: { accessionNumber: accession },
      sections: [
        {
          serviceName: item.panel.name,
          labDepartmentName: item.panel.department,
          certifiedAt: item.certifiedAt,
          signatoryName: item.panel.signatory,
          investigations: item.investigations,
        },
      ],
    };
    return {
      labResultId: mockId("genx-lab", patientKey, i + 1),
      sampleId,
      serviceCode: item.panel.code,
      serviceName: item.panel.name,
      labDepartmentName: item.panel.department,
      certifiedDate: toDmy(item.runItem.certifiedDay),
      certifiedAt: item.certifiedAt,
      collectedAt: item.collectedAt,
      status: "Certified",
      uhid: item.patient.uhid,
      print: {
        contentType: "application/json",
        fileName: `lab-report-${sampleId}.json`,
        contentBase64: toBase64(JSON.stringify(report)),
      },
    };
  });
};

/** One page of GenX lab reports, newest certified first. page is 0-based. */
export const buildGenx2LabResults = (patientKey, { page = 0 } = {}) => {
  const all = genxReports(patientKey);
  const pageNo = Math.max(0, Number(page) || 0);
  const totalPages = Math.max(1, Math.ceil(all.length / GENX2_PAGE_SIZE));
  return {
    data: all.slice(pageNo * GENX2_PAGE_SIZE, (pageNo + 1) * GENX2_PAGE_SIZE),
    page: pageNo,
    size: GENX2_PAGE_SIZE,
    totalPages,
    totalElements: all.length,
  };
};

/* ------------------------------------------------------------------------------------------
 * Zydus / MAHE (isGenxIntegratedIpdHospital) standalone Lab Results page only.
 * GET /ictApiProxy/emr/lab/result/list?mrno&noOfDays  body: { data: [...] }
 * GET /ictApiProxy/emr/serviceorder/radiology/orders?mrno&noOfDays  body: { data: [...] }
 * ---------------------------------------------------------------------------------------- */

export const buildZydusLabResultList = (patientKey) => {
  const rows = [];
  panelsOf(patientKey).forEach((panel) => {
    panel.runs.forEach((runItem, runIndex) => {
      const sampleId = sampleIdOf(patientKey, panel, runItem);
      const labResultId = `${sampleId}-R`;
      rows.push({
        labResultId,
        sampleId,
        serviceCode: panel.code,
        serviceName: panel.name,
        certifiedDate: toDmy(runItem.certifiedDay),
        departmentName: panel.department,
        labResultParameters: panel.params
          .map((param, paramIndex) => {
            const value = param.values[runIndex];
            if (value === null || value === undefined) return null;
            return {
              labResultParameterId: `${labResultId}-P${paramIndex + 1}`,
              parameterName: param.name,
              resultValue: String(value),
              unit: param.unit,
              referenceRange: param.range !== undefined ? param.range || "-" : `${param.min} - ${param.max}`,
              flag: flagOf(param, runIndex),
            };
          })
          .filter(Boolean),
      });
    });
  });
  return { data: rows };
};

export const buildZydusRadiologyOrders = (patientKey) => ({
  data: (SCANS[patientKey] || SCANS.stylus).map((scan) => ({
    orderId: `RAD-DEMO${patientKey === "typed" ? 2 : 1}-${String(scan.n).padStart(3, "0")}`,
    serviceName: scan.name,
    orderStatus: "Reported",
    orderConformedDate: at(scan.day, scan.clock),
  })),
});

/** Certified lab runs (for activity logs): { serviceName, certifiedDay, reported, department }. */
export const listLabRuns = (patientKey) =>
  panelsOf(patientKey).flatMap((panel) =>
    panel.runs.map((runItem) => ({
      serviceName: panel.name,
      department: panel.department,
      signatory: panel.signatory,
      certifiedDay: runItem.certifiedDay,
      reported: runItem.reported,
      certifiedAt: at(runItem.certifiedDay, runItem.reported),
    }))
  );

/** Scan uploads (for activity logs): { name, subCategory, day, clock, by }. */
export const listScans = (patientKey) =>
  (SCANS[patientKey] || SCANS.stylus).map(({ name, subCategory, day, clock, by }) => ({ name, subCategory, day, clock, by }));

/** Every PNG asset the lab fixtures point at, with what the image should show. */
export const LAB_ASSETS = Object.freeze(
  Object.entries(SCANS).flatMap(([key, scans]) =>
    scans.map((scan) => ({
      path: mockDocUrl(scan.asset),
      patientKey: key,
      describe: `${scan.name} report for ${patientOf(key).name}: ${scan.impression}`,
    }))
  )
);
