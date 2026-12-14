// Mock nursing data grounded in GenX admission frontend / mock backend shapes.
// Every field maps to a real API response from GenX nursing modules.

const today = new Date().toISOString().split("T")[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
const twoDaysAgo = new Date(Date.now() - 172800000).toISOString().split("T")[0];
const threeDaysAgo = new Date(Date.now() - 259200000).toISOString().split("T")[0];

const VITAL_RANGES = {
  spo2: { low: 92 },
  hr: { low: 50, high: 120 },
  systolic: { low: 90, high: 180 },
  temp: { high: 38.5 },
  rbs: { low: 70, high: 250 },
  pain: { high: 7 },
};

const PATIENT_PROFILES = [
  {
    vitals: { systolic: 88, diastolic: 52, hr: 132, spo2: 88, temp: 39.2, rr: 28, pain: 4, observed_at: today + "T07:45:00" },
    labs: [{ name: "K+", value: "6.2 mEq/L", direction: "high" }, { name: "Creatinine", value: "3.8 mg/dL", direction: "high" }],
    nursingNote: { author: "Priya Nair", shift: "MORNING", recordedAt: today + "T07:45:00" },
    fluidBalance: { netMl: 890, intake: 2100, output: 1210, signal: "Positive" },
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 2,
    admittedOn: twoDaysAgo,
    diagnosis: "Acute Gastritis",
    gcs: null,
    morseFallRisk: null,
    responseToTreatment: "Stable",
    mar: { drugTotal: 5, drugGiven: 3, drugHeld: 0, infusionTotal: 1, infusionRunning: 1 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 120, diastolic: 80, hr: 72, spo2: 98, temp: 37.0, rr: 16, pain: 2, observed_at: today + "T06:00:00" },
    labs: [],
    nursingNote: { author: "Anjali Rao", shift: "NIGHT", recordedAt: today + "T02:10:00" },
    fluidBalance: { netMl: 300, signal: "Positive" },
    diabeticChart: { rbs: 242, insulin: "6U Actrapid", readingAt: today + "T08:30:00" },
    activeProcedures: [],
    medsDue: 1,
    admittedOn: twoDaysAgo,
    diagnosis: "Type 2 Diabetes Management",
    gcs: 15,
    morseFallRisk: 20,
    responseToTreatment: "Improving",
    mar: { drugTotal: 4, drugGiven: 3, drugHeld: 0, infusionTotal: 0, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 152, diastolic: 96, hr: 98, spo2: 94, temp: 37.8, rr: 20, pain: 3, observed_at: today + "T07:00:00" },
    labs: [{ name: "Troponin", value: "0.8 ng/mL", direction: "high" }],
    nursingNote: { author: "Kavitha Menon", shift: "MORNING", recordedAt: today + "T06:30:00" },
    fluidBalance: { netMl: -200, intake: 1200, output: 1400, signal: "Negative" },
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 3,
    admittedOn: yesterday,
    diagnosis: "Hypertension, Evaluation",
    gcs: null,
    morseFallRisk: 35,
    responseToTreatment: "No Change",
    mar: { drugTotal: 6, drugGiven: 4, drugHeld: 0, infusionTotal: 1, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 118, diastolic: 76, hr: 68, spo2: 99, temp: 36.6, rr: 14, pain: 1, observed_at: today + "T06:00:00" },
    labs: [],
    nursingNote: { author: "Priya Nair", shift: "MORNING", recordedAt: today + "T07:00:00" },
    fluidBalance: null,
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 0,
    admittedOn: yesterday,
    diagnosis: "Migraine, Chronic",
    gcs: 15,
    morseFallRisk: 15,
    responseToTreatment: "Improving",
    mar: { drugTotal: 3, drugGiven: 2, drugHeld: 0, infusionTotal: 0, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 96, diastolic: 58, hr: 110, spo2: 91, temp: 37.5, rr: 22, pain: 5, observed_at: today + "T07:30:00" },
    labs: [{ name: "BNP", value: "850 pg/mL", direction: "high" }, { name: "Troponin", value: "2.1 ng/mL", direction: "high" }, { name: "K+", value: "5.8 mEq/L", direction: "high" }],
    nursingNote: { author: "Kavitha Menon", shift: "MORNING", recordedAt: today + "T07:30:00" },
    fluidBalance: { netMl: 1450, intake: 2800, output: 1350, signal: "Positive" },
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 4,
    admittedOn: twoDaysAgo,
    diagnosis: "Acute Myocardial Infarction",
    gcs: 14,
    morseFallRisk: 55,
    responseToTreatment: "Deteriorating",
    mar: { drugTotal: 8, drugGiven: 5, drugHeld: 1, infusionTotal: 2, infusionRunning: 1 },
    isReferral: true,
    referralReason: "Cardiology consult for intervention",
    dialysisStatus: null,
    transfusionStatus: "In progress",
  },
  {
    vitals: { systolic: 116, diastolic: 74, hr: 76, spo2: 97, temp: 36.9, rr: 16, pain: 0, observed_at: today + "T06:00:00" },
    labs: [],
    nursingNote: { author: "Anjali Rao", shift: "NIGHT", recordedAt: today + "T02:00:00" },
    fluidBalance: { netMl: 200, intake: 1600, output: 1400, signal: "Positive" },
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 1,
    admittedOn: yesterday,
    diagnosis: "Post-operative Monitoring",
    gcs: 15,
    morseFallRisk: 45,
    responseToTreatment: "Stable",
    mar: { drugTotal: 5, drugGiven: 4, drugHeld: 0, infusionTotal: 0, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: "Running",
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 138, diastolic: 85, hr: 92, spo2: 95, temp: 37.4, rr: 20, pain: 8, observed_at: today + "T07:15:00" },
    labs: [],
    nursingNote: { author: "Priya Nair", shift: "MORNING", recordedAt: today + "T07:15:00" },
    fluidBalance: null,
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 2,
    admittedOn: today,
    diagnosis: "Cerebrovascular Accident",
    isMlc: true,
    gcs: 12,
    morseFallRisk: 65,
    responseToTreatment: "Deteriorating",
    mar: { drugTotal: 6, drugGiven: 3, drugHeld: 0, infusionTotal: 1, infusionRunning: 1 },
    isReferral: true,
    referralReason: "Neurology urgent evaluation",
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 122, diastolic: 78, hr: 80, spo2: 98, temp: 37.1, rr: 16, pain: 3, observed_at: today + "T07:45:00" },
    labs: [{ name: "WBC", value: "14.2 K/uL", direction: "high" }],
    nursingNote: { author: "Priya Nair", shift: "MORNING", recordedAt: today + "T07:45:00" },
    fluidBalance: { netMl: 400, intake: 1800, output: 1400, signal: "Positive" },
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 1,
    admittedOn: yesterday,
    diagnosis: "Appendicitis, Pre-op",
    gcs: 15,
    morseFallRisk: 25,
    responseToTreatment: "Stable",
    mar: { drugTotal: 4, drugGiven: 3, drugHeld: 0, infusionTotal: 0, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 124, diastolic: 78, hr: 82, spo2: 98, temp: 37.0, rr: 16, pain: 4, observed_at: today + "T06:30:00" },
    labs: [],
    nursingNote: { author: "Deepa Rajan", shift: "MORNING", recordedAt: today + "T06:30:00" },
    fluidBalance: null,
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 0,
    admittedOn: today,
    diagnosis: "Total Knee Replacement",
    gcs: 15,
    morseFallRisk: 40,
    responseToTreatment: "No Change",
    mar: { drugTotal: 3, drugGiven: 2, drugHeld: 0, infusionTotal: 0, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
  {
    vitals: { systolic: 118, diastolic: 76, hr: 74, spo2: 99, temp: 36.8, rr: 15, pain: 2, observed_at: today + "T06:00:00" },
    labs: [],
    nursingNote: { author: "Sunita Verma", shift: "NIGHT", recordedAt: today + "T01:00:00" },
    fluidBalance: null,
    diabeticChart: null,
    activeProcedures: [],
    medsDue: 1,
    admittedOn: today,
    diagnosis: "Laparoscopic Cholecystectomy",
    gcs: 15,
    morseFallRisk: 20,
    responseToTreatment: "No Change",
    mar: { drugTotal: 3, drugGiven: 2, drugHeld: 0, infusionTotal: 0, infusionRunning: 0 },
    isReferral: false,
    referralReason: null,
    dialysisStatus: null,
    transfusionStatus: null,
  },
];

function simpleHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function checkVitalFlags(vitals) {
  if (!vitals) return [];
  const flags = [];
  if (vitals.spo2 && vitals.spo2 < VITAL_RANGES.spo2.low)
    flags.push({ label: "SpO2", value: vitals.spo2 + "%", direction: "low" });
  if (vitals.hr && vitals.hr > VITAL_RANGES.hr.high)
    flags.push({ label: "HR", value: String(vitals.hr), direction: "high" });
  if (vitals.hr && vitals.hr < VITAL_RANGES.hr.low)
    flags.push({ label: "HR", value: String(vitals.hr), direction: "low" });
  if (vitals.systolic && vitals.systolic > VITAL_RANGES.systolic.high)
    flags.push({ label: "BP", value: vitals.systolic + "/" + vitals.diastolic, direction: "high" });
  if (vitals.systolic && vitals.systolic < VITAL_RANGES.systolic.low)
    flags.push({ label: "BP", value: vitals.systolic + "/" + vitals.diastolic, direction: "low" });
  if (vitals.temp && vitals.temp > VITAL_RANGES.temp.high)
    flags.push({ label: "Temp", value: vitals.temp + "°C", direction: "high" });
  if (vitals.pain != null && vitals.pain >= VITAL_RANGES.pain.high)
    flags.push({ label: "Pain", value: vitals.pain + "/10", direction: "high" });
  return flags;
}

function buildClinicalChips(profile) {
  const chips = [];

  if (profile.fluidBalance && (profile.fluidBalance.netMl > 500 || profile.fluidBalance.netMl < -300)) {
    const sign = profile.fluidBalance.netMl >= 0 ? "+" : "";
    chips.push({ type: "fluid", chipLabel: "Net", chipValue: sign + profile.fluidBalance.netMl + " mL", color: profile.fluidBalance.netMl > 1000 ? "amber" : "blue", icon: "weather/drop", tooltipData: { intake: profile.fluidBalance.intake, output: profile.fluidBalance.output, net: sign + profile.fluidBalance.netMl + " mL" } });
  }

  if (profile.diabeticChart) {
    const rbs = profile.diabeticChart.rbs;
    const outOfRange = rbs > VITAL_RANGES.rbs.high || rbs < VITAL_RANGES.rbs.low;
    chips.push({ type: "rbs", chipLabel: "RBS", chipValue: rbs + " mg/dL", color: outOfRange ? "red" : "blue", icon: "chart/chart-2", tooltipData: { rbs: rbs + " mg/dL", insulin: profile.diabeticChart.insulin || null, readingAt: profile.diabeticChart.readingAt || null } });
  }

  if (profile.vitals?.pain >= 4 && profile.vitals.pain < VITAL_RANGES.pain.high) {
    chips.push({ type: "pain", chipLabel: "Pain", chipValue: profile.vitals.pain + "/10", color: "amber", icon: "medical/heart-rate" });
  }

  if (profile.gcs != null && profile.gcs <= 14) {
    chips.push({ type: "gcs", chipLabel: "GCS", chipValue: String(profile.gcs), color: profile.gcs <= 8 ? "red" : "amber", icon: "content-edit/clipboard-tick" });
  }

  if (profile.morseFallRisk != null && profile.morseFallRisk >= 45) {
    chips.push({ type: "morse", chipLabel: "Fall risk", chipValue: String(profile.morseFallRisk), color: profile.morseFallRisk >= 51 ? "red" : "amber", icon: "essential/danger" });
  }

  if (profile.dialysisStatus) {
    chips.push({ type: "dialysis", chipLabel: "Dialysis", chipValue: profile.dialysisStatus.toLowerCase(), color: "blue", icon: "business/health" });
  }

  if (profile.transfusionStatus) {
    chips.push({ type: "transfusion", chipLabel: "Transfusion", chipValue: profile.transfusionStatus.toLowerCase(), color: "blue", icon: "weather/drop" });
  }

  if (profile.mar) {
    const { drugTotal, drugGiven, drugHeld, infusionTotal, infusionRunning } = profile.mar;
    chips.push({
      type: "mar",
      given: drugGiven,
      total: drugTotal,
      held: drugHeld || 0,
      infusions: infusionRunning || 0,
      infusionTotal: infusionTotal || 0,
      color: "mar",
      icon: "medical/give-pill",
    });
  }

  return chips;
}

function timeAgo(isoString) {
  if (!isoString) return "";
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + " min ago";
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + "h ago";
  return Math.floor(hrs / 24) + "d ago";
}

function dayCount(admittedOn) {
  if (!admittedOn) return null;
  const diff = Date.now() - new Date(admittedOn).getTime();
  return Math.floor(diff / 86400000) + 1;
}

function isNewToday(admittedOn) {
  if (!admittedOn) return false;
  return admittedOn === today;
}

export function getWardMockData(patientId, index) {
  const idx = patientId
    ? simpleHash(String(patientId)) % PATIENT_PROFILES.length
    : (index ?? 0) % PATIENT_PROFILES.length;
  const profile = PATIENT_PROFILES[idx];

  const vitalFlags = checkVitalFlags(profile.vitals);
  const clinicalChips = buildClinicalChips(profile);

  return {
    vitals: profile.vitals,
    flags: vitalFlags,
    abnormalLabCount: profile.labs.length,
    abnormalLabs: profile.labs,
    clinicalChips,
    lastNursingNote: profile.nursingNote
      ? { ...profile.nursingNote, ago: timeAgo(profile.nursingNote.recordedAt) }
      : null,
    fluidBalance: profile.fluidBalance,
    mar: profile.mar,
    medsDue: profile.medsDue,
    admittedOn: profile.admittedOn,
    dayCount: dayCount(profile.admittedOn),
    isNewToday: isNewToday(profile.admittedOn),
    diagnosis: profile.diagnosis,
    isMlc: profile.isMlc || false,
    responseToTreatment: profile.responseToTreatment,
    isReferral: profile.isReferral || false,
    referralReason: profile.referralReason,
    hasFlaggedValues: vitalFlags.length > 0 || profile.labs.length > 0,
    hasAnyChips: vitalFlags.length > 0 || profile.labs.length > 0 || clinicalChips.length > 0,
  };
}

export function getOverviewStats(patients) {
  const wards = new Set();
  let newToday = 0;
  let flagged = 0;
  let referrals = 0;

  patients.forEach((p) => {
    if (p.ward) wards.add(p.ward);
    if (p.isNewToday) newToday++;
    if (p.hasFlaggedValues) flagged++;
    if (p.isReferral) referrals++;
  });

  return {
    total: patients.length,
    wardCount: wards.size || 1,
    newToday,
    flagged,
    referrals,
  };
}

export function groupByWard(patients) {
  const wardMap = {};
  patients.forEach((p) => {
    const key = p.ward || "Unknown Ward";
    if (!wardMap[key]) wardMap[key] = [];
    wardMap[key].push(p);
  });
  Object.values(wardMap).forEach((list) =>
    list.sort((a, b) => (a.bed || "").localeCompare(b.bed || "", undefined, { numeric: true }))
  );
  return wardMap;
}
