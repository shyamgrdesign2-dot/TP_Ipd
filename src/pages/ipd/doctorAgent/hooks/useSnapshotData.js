import { useEffect, useRef, useState } from "react";
import {
  fetchNursingVitalsLatest,
  fetchLabResults,
  fetchBloodTransfusion,
  fetchSummaryAssessment,
  fetchNursingDailyProgress,
  fetchFluidBalance,
  fetchMOProgressNotes,
  fetchNursingProgressNotes,
} from "../services/nursingApi";
import { normalizeVitals } from "../utils/vitals";
import { asLocalWallClock } from "../utils/datetime";
import { isGenxIntegratedIpdHospital } from "../../../../utils/utils";

function normalizeLabs(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : raw.labs || raw.results || [];
  return list
    .filter((l) => l.flag || l.direction || l.isAbnormal || l.status === "abnormal")
    .map((l) => ({
      name: l.name || l.testName || l.test_name || "",
      value: String(l.value || l.result || ""),
      unit: l.unit || "",
      flag: l.flag || l.direction || (l.isAbnormal ? "high" : null),
      refRange: l.refRange || l.ref_range || l.reference || "",
      date: l.date || l.recordedAt || "",
    }));
}

function normalizeBloodTransfusion(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  return list.filter(Boolean).map((r) => ({
    id: r.id || r._id,
    status: r.status || "Unknown",
    bloodGroup: r.bloodGroup || r.blood_group || "",
    component: r.component || r.blood_component || "",
    volume: r.volume || r.volumeOrdered || 0,
    volumeTransfused: r.volumeTransfused || r.volume_transfused || 0,
    reaction: r.reaction || r.adverseReaction || "None",
    startedAt: r.startedAt || r.started_at || "",
    completedAt: r.completedAt || r.completed_at || "",
    recordedBy: r.recordedBy || r.recorded_by || "",
    observations: r.observations || [],
  }));
}

function normalizeNursingNotes(raw) {
  if (!raw) return null;
  const list = Array.isArray(raw) ? raw : [raw];
  const rec = list[0];
  if (!rec) return null;
  return {
    generalCondition: rec.generalCondition || rec.general_condition || "",
    consciousness: rec.consciousness || rec.level_of_consciousness || "",
    diet: rec.diet || rec.dietary_intake || "",
    mobility: rec.mobility || "",
    painScore: rec.painScore ?? rec.pain_score ?? null,
    nursingPlan: rec.nursingPlan || rec.nursing_plan || "",
    shift: rec.shift || "",
    recordedBy: rec.recordedBy || rec.recorded_by || "",
    recordedAt: rec.recordedAt || rec.recorded_at || rec.createdAt || "",
  };
}

function normalizeProgressNotes(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : [];
  return list.map((n) => ({
    id: n.id || n._id,
    type: n.type || "nursing",
    shift: n.shift || "",
    date: n.date || "",
    time: n.time || "",
    author: n.author || n.createdBy || "",
    response: n.response || n.responseToTreatment || "",
    clinicalNotes: n.clinicalNotes || {},
    vitals: n.vitals || null,
    pain: n.pain || null,
  }));
}

function normalizeSummaryAssessment(raw) {
  if (!raw) return null;
  const rec = Array.isArray(raw) ? raw[0] : raw;
  if (!rec) return null;

  const pain = rec.pain || null;
  const braden = rec.braden || null;
  const fallRisk = rec.fallRisk || rec.fall_risk || null;
  const adl = rec.adl || null;

  const hasPain = pain && pain.score != null;
  const hasBraden = braden && braden.totalScore != null;
  const hasFall = fallRisk && fallRisk.totalScore != null;

  const riskScores =
    hasPain || hasBraden || hasFall
      ? {
          painScore: pain?.score ?? null,
          painSeverity: pain?.severity || "",
          painLocation: pain?.location || "",
          painInterpretation: pain?.interpretation || "",
          bradenScore: braden?.totalScore ?? null,
          bradenRisk: braden?.pressureInjuryRisk || "",
          bradenPrevention: braden?.preventionPlan || "",
          fallScore: fallRisk?.totalScore ?? null,
          fallRisk: fallRisk?.riskLevel || "",
          fallPrevention: fallRisk?.fallPreventionPlan || "",
          adlScore: adl?.totalScore ?? null,
          adlLevel: adl?.dependencyLevel || "",
        }
      : rec.riskScores || rec.risk_scores
        ? {
            bradenScore: rec.riskScores?.bradenScore ?? rec.risk_scores?.braden ?? null,
            fallScore: rec.riskScores?.fallScore ?? rec.risk_scores?.fall ?? null,
            painScore: rec.riskScores?.painScore ?? rec.risk_scores?.pain ?? null,
          }
        : null;

  const clinicalSummary = rec.briefClinicalSummary || rec.brief_clinical_summary || "";
  const handoverHighlights = rec.handoverHighlights || rec.handover_highlights || "";
  const arrivalAssessment = rec.arrivalAssessment || rec.arrival_assessment || null;

  const bloodSugar = rec.bloodSugar || rec.blood_sugar || rec.rbs || null;
  const fluid = rec.fluidBalance || rec.fluid_balance || rec.fluid || null;
  const mar = rec.mar || rec.medications || null;
  const chemo = rec.chemo || rec.chemotherapy || null;
  const dialysis = rec.dialysis || null;
  const infectionControl = rec.infectionControl || rec.infection_control || null;

  return {
    riskScores,
    clinicalSummary,
    handoverHighlights,
    arrivalAssessment,
    bloodSugar,
    fluid,
    mar,
    chemo,
    dialysis,
    infectionControl,
  };
}

const EMPTY = {
  vitals: null,
  keyLabs: [],
  bloodTransfusion: [],
  nursingNote: null,
  nursingProgressNotes: [],
  moProgressNotes: [],
  riskScores: null,
  clinicalSummary: "",
  handoverHighlights: "",
  arrivalAssessment: null,
  painTrend: null,
  latestResponse: "",
  bloodSugar: null,
  fluid: null,
  mar: null,
  chemo: null,
  dialysis: null,
  infectionControl: null,
  loading: true,
  error: null,
};

export default function useSnapshotData(patientId, admissionId, admissionNo) {
  const [data, setData] = useState(EMPTY);
  const fetchKeyRef = useRef(null);

  useEffect(() => {
    if (!patientId || !admissionId) {
      setData(EMPTY);
      return;
    }

    // Nursing/GenX clinical APIs exist only for Zydus/MAHE — other hospitals get no
    // snapshot data and must not fire these requests.
    if (!isGenxIntegratedIpdHospital()) {
      setData({ ...EMPTY, loading: false });
      return;
    }

    const key = `${patientId}-${admissionId}-${admissionNo || ""}`;
    if (fetchKeyRef.current === key) return;
    fetchKeyRef.current = key;

    setData({ ...EMPTY, loading: true });

    const results = { ...EMPTY, loading: false };

    const fetches = [
      fetchNursingVitalsLatest(admissionId)
        .then((raw) => {
          results.vitals = normalizeVitals(raw);
        })
        .catch(() => {}),

      // Labs + blood transfusion are keyed by admission NUMBER; skip if we don't have it.
      admissionNo
        ? fetchLabResults(admissionNo)
            .then((raw) => {
              results.keyLabs = normalizeLabs(raw);
            })
            .catch(() => {})
        : Promise.resolve(),

      admissionNo
        ? fetchBloodTransfusion(admissionNo)
            .then((raw) => {
              results.bloodTransfusion = normalizeBloodTransfusion(raw);
            })
            .catch(() => {})
        : Promise.resolve(),

      fetchNursingDailyProgress(admissionId)
        .then((raw) => {
          results.nursingNote = normalizeNursingNotes(raw);
          const dp = raw?.daily_progress || raw;
          if (dp?.pain_trend) {
            results.painTrend = dp.pain_trend;
          }
          if (dp?.response_to_treatment?.status) {
            results.latestResponse = dp.response_to_treatment.status;
          }
        })
        .catch(() => {}),

      fetchFluidBalance(admissionId)
        .then((raw) => {
          const entries = raw?.entries || (Array.isArray(raw) ? raw : []);
          if (entries.length > 0) {
            const latest = entries[0];
            results.fluid = {
              totalIntake: latest.total_intake_ml ?? latest.total_intake ?? 0,
              totalOutput: latest.total_output_ml ?? latest.total_output ?? 0,
              net: latest.net_ml ?? null,
              // recorded_at is an IST wall clock wearing a "Z" — read it as local, not UTC.
              recordedAt: asLocalWallClock(latest.recorded_at || ""),
            };
          }
        })
        .catch(() => {}),

      fetchSummaryAssessment(admissionId)
        .then((raw) => {
          const summary = normalizeSummaryAssessment(raw);
          if (summary) {
            results.riskScores = summary.riskScores;
            results.clinicalSummary = summary.clinicalSummary;
            results.handoverHighlights = summary.handoverHighlights;
            results.arrivalAssessment = summary.arrivalAssessment;
            results.bloodSugar = summary.bloodSugar;
            results.fluid = summary.fluid;
            results.mar = summary.mar;
            results.chemo = summary.chemo;
            results.dialysis = summary.dialysis;
            results.infectionControl = summary.infectionControl;
          }
        })
        .catch(() => {}),

      fetchNursingProgressNotes(admissionId)
        .then((notes) => {
          results.nursingProgressNotes = notes || [];
        })
        .catch(() => {}),

      fetchMOProgressNotes(patientId, admissionId)
        .then((notes) => {
          results.moProgressNotes = notes || [];
        })
        .catch(() => {}),
    ];

    Promise.all(fetches).then(() => {
      if (fetchKeyRef.current !== key) return;

      if (!results.vitals) {
        const allNotes = [
          ...(results.nursingProgressNotes || []),
          ...(results.moProgressNotes || []),
        ];
        for (const note of allNotes) {
          if (note.vitals) {
            const vitals = normalizeVitals(note.vitals);
            if (vitals) {
              results.vitals = {
                ...vitals,
                recordedAt: vitals.recordedAt || (note.date ? note.date + "T" + (note.time || "00:00") : null),
                recordedBy: vitals.recordedBy || note.author || null,
              };
              break;
            }
          }
        }
      }

      setData(results);
    });
  }, [patientId, admissionId, admissionNo]);

  return data;
}
