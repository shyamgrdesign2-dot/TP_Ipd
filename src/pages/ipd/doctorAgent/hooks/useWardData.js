import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { getOverviewStats, groupByWard } from "../services/wardMockData";
import {
  fetchNursingVitalsLatest,
  fetchLabResults,
  fetchBloodTransfusion,
  fetchNursingDailyProgress,
  fetchFluidBalance,
  fetchSummaryAssessment,
} from "../services/nursingApi";
import { normalizeVitals, normalizeWardVitals } from "../utils/vitals";
import ApiProgressNotes from "../../../../api/services/ipd/ApiProgressNotes";
import { isGenxIntegratedIpdHospital } from "../../../../utils/utils";

// Patients enriched per round of clinical fetches (see the batching in useWardData).
const CLINICAL_BATCH_SIZE = 5;

const VITAL_RANGES = {
  spo2: { low: 92 },
  hr: { low: 50, high: 120 },
  systolic: { low: 90, high: 180 },
  temp: { high: 38.5 },
  pain: { high: 7 },
};

function normalizePatient(raw, index) {
  const id = raw.patientId || raw.id || raw._id || `mock-${index}`;
  const name = raw.patientName || raw.details?.name || raw.name || "Unknown";
  const bed = raw.bedNumber || raw.room?.title || raw.bed || "";
  const ward = raw.ward?.title || raw.ward || "";
  const gender = raw.gender || raw.details?.gender || "";
  const age = raw.age || raw.details?.age || "";
  const admissionId = raw.admissionId || raw.id || raw._id || "";
  const admissionNo = raw.admissionNo || raw.admission_no || "";
  const doctorName = raw.doctorName || raw.doctor?.name || "";
  const admittedOn = raw.admittedOn || raw.admissionDate || "";
  const uhid = raw.mrno || raw.details?.pm_pid || "";
  const diagnosis = raw.diagnosis || "";

  return { id, name, bed, ward, gender, age, admissionId, admissionNo, doctorName, admittedOn, uhid, diagnosis, _raw: raw };
}

function checkVitalFlags(vitals) {
  if (!vitals) return [];
  const flags = [];
  if (vitals.spo2 != null && vitals.spo2 < VITAL_RANGES.spo2.low)
    flags.push({ label: "SpO2", value: vitals.spo2 + "%", direction: "low" });
  if (vitals.hr != null && vitals.hr > VITAL_RANGES.hr.high)
    flags.push({ label: "HR", value: String(vitals.hr), direction: "high" });
  if (vitals.hr != null && vitals.hr < VITAL_RANGES.hr.low)
    flags.push({ label: "HR", value: String(vitals.hr), direction: "low" });
  if (vitals.systolic != null && vitals.systolic > VITAL_RANGES.systolic.high)
    flags.push({ label: "BP", value: vitals.systolic + "/" + vitals.diastolic, direction: "high" });
  if (vitals.systolic != null && vitals.systolic < VITAL_RANGES.systolic.low)
    flags.push({ label: "BP", value: vitals.systolic + "/" + vitals.diastolic, direction: "low" });
  if (vitals.temp != null && vitals.temp > VITAL_RANGES.temp.high)
    flags.push({ label: "Temp", value: vitals.temp + "°C", direction: "high" });
  if (vitals.pain != null && vitals.pain >= VITAL_RANGES.pain.high)
    flags.push({ label: "Pain", value: vitals.pain + "/10", direction: "high" });
  return flags;
}

function normalizeLabs(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : raw.labs || raw.results || [];
  return list
    .filter((l) => l.flag || l.direction || l.isAbnormal || l.status === "abnormal")
    .map((l) => ({
      name: l.name || l.testName || l.test_name || "",
      value: (l.value || l.result || "") + " " + (l.unit || ""),
      direction: l.flag || l.direction || "high",
    }));
}

function dayCount(admittedOn) {
  if (!admittedOn) return null;
  const diff = Date.now() - new Date(admittedOn).getTime();
  return Math.max(1, Math.ceil(diff / 86400000));
}

function isNewToday(admittedOn) {
  if (!admittedOn) return false;
  return admittedOn.split("T")[0] === new Date().toISOString().split("T")[0];
}

function buildClinicalChips(patient) {
  const chips = [];

  if (patient.fluidBalance) {
    const fb = patient.fluidBalance;
    const net = fb.net;
    const isAlert = Math.abs(net) > 500;
    chips.push({
      type: "fluid",
      chipLabel: "Fluid",
      chipValue: (net > 0 ? "+" : "") + net + " mL",
      color: isAlert ? "amber" : "blue",
      icon: "weather/drop",
      tooltipData: {
        intake: fb.intake,
        output: fb.output,
        net: (net > 0 ? "+" : "") + net + " mL",
      },
    });
  }

  if (patient.bloodSugar && patient.bloodSugar.value) {
    const bs = patient.bloodSugar;
    const val = Number(bs.value);
    const isHigh = val > 180;
    const isLow = val < 70;
    chips.push({
      type: "rbs",
      chipLabel: "RBS",
      chipValue: val + " mg/dL",
      color: isHigh || isLow ? "amber" : "blue",
      icon: "medical/health",
      tooltipData: {
        rbs: val + " mg/dL",
        readingAt: bs.recordedAt,
      },
    });
  }

  if (patient.mar) {
    const { drugTotal, drugGiven, drugHeld, infusionTotal, infusionRunning } = patient.mar;
    chips.push({
      type: "mar",
      given: drugGiven || 0,
      total: drugTotal || 0,
      held: drugHeld || 0,
      infusions: infusionRunning || 0,
      infusionTotal: infusionTotal || 0,
      color: "mar",
      icon: "medical/give-pill",
    });
  }

  if (patient.transfusionStatus) {
    chips.push({
      type: "transfusion",
      chipLabel: "Transfusion",
      chipValue: patient.transfusionStatus.toLowerCase(),
      color: "blue",
      icon: "weather/drop",
    });
  }

  return chips;
}

async function fetchPatientClinicalData(patient) {
  const { id: patientId, admissionId, admissionNo } = patient;
  const result = {
    vitals: null,
    flags: [],
    abnormalLabCount: 0,
    abnormalLabs: [],
    clinicalChips: [],
    mar: null,
    responseToTreatment: null,
    transfusionStatus: null,
    fluidBalance: null,
    bloodSugar: null,
    dayCount: dayCount(patient.admittedOn),
    isNewToday: isNewToday(patient.admittedOn),
    hasFlaggedValues: false,
    hasAnyChips: false,
  };

  const fetches = [];

  // Nursing/GenX clinical APIs exist only for Zydus/MAHE — other hospitals get the
  // bare patient row with no clinical chips and must not fire these requests.
  if (!isGenxIntegratedIpdHospital()) {
    return result;
  }

  if (admissionId) {
    fetches.push(
      fetchNursingVitalsLatest(admissionId)
        .then((data) => {
          const vitals = normalizeWardVitals(data);
          if (vitals) {
            result.vitals = vitals;
            result.flags = checkVitalFlags(vitals);
          }
        })
        .catch(() => {})
    );

    if (admissionNo) {
      fetches.push(
        fetchLabResults(admissionNo)
          .then((data) => {
            const labs = normalizeLabs(data);
            result.abnormalLabs = labs;
            result.abnormalLabCount = labs.length;
          })
          .catch(() => {})
      );

      fetches.push(
        fetchBloodTransfusion(admissionNo)
          .then((data) => {
            const records = Array.isArray(data) ? data : data ? [data] : [];
            const active = records.find(
              (r) => r.status === "In Progress" || r.status === "Running"
            );
            if (active) result.transfusionStatus = "In progress";
          })
          .catch(() => {})
      );
    }

    fetches.push(
      fetchNursingDailyProgress(admissionId)
        .then((raw) => {
          const dp = raw?.daily_progress || raw;
          if (dp?.response_to_treatment) {
            var status = typeof dp.response_to_treatment === "string"
              ? dp.response_to_treatment
              : dp.response_to_treatment.status;
            if (status) result.responseToTreatment = status;
          }
        })
        .catch(() => {})
    );

    fetches.push(
      fetchFluidBalance(admissionId)
        .then((raw) => {
          const entries = raw?.entries || (Array.isArray(raw) ? raw : []);
          if (entries.length > 0) {
            const latest = entries[0];
            const intake = latest.total_intake_ml ?? latest.total_intake ?? 0;
            const output = latest.total_output_ml ?? latest.total_output ?? 0;
            const net = latest.net_ml ?? (intake - output);
            result.fluidBalance = { intake, output, net };
          }
        })
        .catch(() => {})
    );

    fetches.push(
      fetchSummaryAssessment(admissionId)
        .then((raw) => {
          const rec = Array.isArray(raw) ? raw[0] : raw;
          if (!rec) return;
          const bs = rec.bloodSugar || rec.blood_sugar || rec.rbs;
          if (bs) {
            const list = Array.isArray(bs) ? bs : [bs];
            const latest = list[list.length - 1];
            if (latest) {
              result.bloodSugar = {
                value: latest.bloodSugar || latest.value || latest.rbs,
                type: latest.readingType || latest.type || "RBS",
                recordedAt: latest.recordedAt || "",
              };
            }
          }
        })
        .catch(() => {})
    );
  }

  if (patientId && admissionId) {
    fetches.push(
      ApiProgressNotes.getProgressNotes({ patientId, admissionId })
        .then((res) => {
          const notes = Array.isArray(res?.data || res) ? (res?.data || res) : [];
          const nursing = notes.filter((n) => n.type === "nursing");
          if (nursing.length > 0) {
            const latest = nursing[0];
            if (!result.responseToTreatment && latest.response) {
              result.responseToTreatment = latest.response;
            }
          }
          if (!result.vitals) {
            for (const note of notes) {
              if (note.vitals) {
                const normalized = normalizeVitals(note.vitals);
                if (normalized) {
                  result.vitals = normalizeWardVitals({
                    ...normalized,
                    recordedAt: normalized.recordedAt || (note.date ? note.date + "T" + (note.time || "00:00") : null),
                  });
                  result.flags = checkVitalFlags(result.vitals);
                  break;
                }
              }
            }
          }
        })
        .catch(() => {})
    );
  }

  await Promise.all(fetches);

  result.clinicalChips = buildClinicalChips(result);
  result.hasFlaggedValues = result.flags.length > 0 || result.abnormalLabCount > 0;
  result.hasAnyChips =
    result.flags.length > 0 ||
    result.abnormalLabCount > 0 ||
    result.clinicalChips.length > 0;

  return result;
}

export default function useWardData() {
  const reduxPatients = useSelector((state) => state?.inPatients?.patients?.data);
  const loading = useSelector((state) => state?.inPatients?.patients?.loading);
  const [clinicalData, setClinicalData] = useState({});
  const [clinicalLoading, setClinicalLoading] = useState(false);
  const fetchedIdsRef = useRef(null);

  // Every patient the list page loaded is shown — the ward totals have to match the queue the
  // doctor is looking at. This used to be capped at 10, which silently hid the rest.
  const basePatients = useMemo(() => {
    const all = Array.isArray(reduxPatients) ? reduxPatients : [];
    if (all.length === 0) return [];
    return all.map((p, i) => normalizePatient(p, i));
  }, [reduxPatients]);

  useEffect(() => {
    if (basePatients.length === 0) return;

    const idKey = basePatients.map((p) => p.id).join(",");
    if (fetchedIdsRef.current === idKey) return;
    fetchedIdsRef.current = idKey;

    let cancelled = false;
    setClinicalLoading(true);

    // Each patient costs up to 7 clinical requests, so the enrichment runs in batches instead
    // of firing the whole ward at once. Results are published per batch — cards fill in as they
    // arrive rather than after the slowest patient.
    const runBatches = async () => {
      for (let i = 0; i < basePatients.length; i += CLINICAL_BATCH_SIZE) {
        if (cancelled) return;
        const batch = basePatients.slice(i, i + CLINICAL_BATCH_SIZE);
        const results = await Promise.all(
          batch.map((p) => fetchPatientClinicalData(p).then((data) => ({ id: p.id, data })))
        );
        if (cancelled) return;
        setClinicalData((prev) => {
          const next = { ...prev };
          results.forEach(({ id, data }) => {
            next[id] = data;
          });
          return next;
        });
      }
    };

    runBatches().finally(() => {
      if (!cancelled) setClinicalLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [basePatients]);

  const patients = useMemo(() => {
    return basePatients.map((p) => {
      const clinical = clinicalData[p.id] || {
        vitals: null,
        flags: [],
        abnormalLabCount: 0,
        abnormalLabs: [],
        clinicalChips: [],
        mar: null,
        responseToTreatment: null,
        dayCount: dayCount(p.admittedOn),
        isNewToday: isNewToday(p.admittedOn),
        hasFlaggedValues: false,
        hasAnyChips: false,
      };
      return { ...p, ...clinical };
    });
  }, [basePatients, clinicalData]);

  const overview = useMemo(() => {
    if (patients.length === 0) return null;
    return getOverviewStats(patients);
  }, [patients]);

  const wardGroups = useMemo(() => {
    if (patients.length === 0) return {};
    return groupByWard(patients);
  }, [patients]);

  return {
    patients,
    wardGroups,
    overview,
    loading: (loading ?? false) || clinicalLoading,
  };
}
