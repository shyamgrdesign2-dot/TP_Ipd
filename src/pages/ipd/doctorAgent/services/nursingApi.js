import config from "../../../../config";
import api from "../../../../api/services/axiosService";
import ApiProgressNotes from "../../../../api/services/ipd/ApiProgressNotes";
import ApiAssessment from "../../../../api/services/ipd/ApiAssessment";
import ApiConsultantNotes from "../../../../api/services/ipd/ApiConsultantNotes";
import { toFiniteNumber } from "../utils/vitals";
import { asLocalWallClock } from "../utils/datetime";
import {
  PERSISTANT_STORAGE_KEY_GENX_TOKEN,
} from "../../../../utils/constants";

const baseUrl = { customBaseUrl: config.ipd_api_url };

function genxConfig() {
  const raw = localStorage.getItem(PERSISTANT_STORAGE_KEY_GENX_TOKEN);
  const headers = {};
  if (raw) {
    try {
      headers.genxaccesstoken = JSON.parse(raw);
    } catch {
      headers.genxaccesstoken = raw;
    }
  }
  return { ...baseUrl, headers };
}

function unwrap(res) {
  if (res?.data !== undefined) return res.data;
  return res;
}

export function fetchNursingVitalsLatest(admissionId) {
  return api
    .get(
      `/genx2/nursing/vitals/latest?admissionId=${admissionId}&page=1&limit=10`,
      genxConfig()
    )
    .then(unwrap);
}

// Lab results are keyed by the admission NUMBER (ADM…), not the numeric admissionId.
export function fetchLabResults(admissionNo) {
  return api
    .get(
      `/genx2/nursing/lab-results?admissionNo=${encodeURIComponent(admissionNo)}`,
      genxConfig()
    )
    .then(unwrap);
}

// Blood transfusion is keyed by the admission NUMBER (ADM…), not the numeric admissionId.
export function fetchBloodTransfusion(admissionNo) {
  return api
    .get(
      `/genx2/nursing/blood-transfusion?admissionNo=${encodeURIComponent(admissionNo)}`,
      genxConfig()
    )
    .then(unwrap);
}

export function fetchSummaryAssessment(admissionId) {
  return api
    .get(
      `/genx2/patients/summary-and-assessment?admissionId=${admissionId}`,
      genxConfig()
    )
    .then(unwrap);
}

/**
 * daily-progress is consumed by three derivations (nursing note, progress-notes list,
 * vital trends) across two hooks that all fire when the panel mounts — previously 5
 * separate identical requests per landing. One cached fetch (limit=50, the superset all
 * consumers need) is shared instead; a short TTL keeps the burst deduped while still
 * refreshing on a later revisit.
 */
const DAILY_PROGRESS_TTL_MS = 30_000;
const dailyProgressCache = new Map(); // admissionId -> { promise, ts }

function fetchDailyProgressCached(admissionId) {
  const key = String(admissionId);
  const hit = dailyProgressCache.get(key);
  if (hit && Date.now() - hit.ts < DAILY_PROGRESS_TTL_MS) return hit.promise;

  const promise = api
    .get(
      `/genx2/nursing/daily-progress?admissionId=${admissionId}&page=1&limit=50`,
      genxConfig()
    )
    .then(unwrap)
    .catch((err) => {
      // Don't cache failures — the next caller retries.
      dailyProgressCache.delete(key);
      throw err;
    });
  dailyProgressCache.set(key, { promise, ts: Date.now() });
  return promise;
}

export function fetchNursingDailyProgress(admissionId) {
  return fetchDailyProgressCached(admissionId);
}

export function fetchFluidBalance(admissionId) {
  return api
    .get(
      `/genx2/fluid-balance?admissionId=${admissionId}&page=1&limit=10`,
      genxConfig()
    )
    .then(unwrap);
}

export function fetchProgressNotesByType(patientId, admissionId, type) {
  return ApiProgressNotes.getProgressNotes({ patientId, admissionId }).then(
    (res) => {
      const notes = res?.data || res || [];
      const list = Array.isArray(notes) ? notes : [];
      return list.filter((n) => n.type === type);
    }
  );
}

function slateToText(nodes) {
  if (!nodes || !Array.isArray(nodes)) return typeof nodes === "string" ? nodes : "";
  return nodes
    .map((node) => {
      if (typeof node === "string") return node;
      if (node.text !== undefined) return node.text;
      if (node.children) return slateToText(node.children);
      return "";
    })
    .join("");
}

export function fetchMOProgressNotes(patientId, admissionId) {
  return ApiProgressNotes.getProgressNotes({ patientId, admissionId }).then(
    (res) => {
      const notes = res?.data || res || [];
      const list = Array.isArray(notes) ? notes : [];
      return list.map((n) => {
        const pn = n.progressNotes || {};
        const d = pn.date ? new Date(pn.date) : null;
        const t = pn.time ? new Date(pn.time) : d;
        return {
          id: n._id || n.id,
          date: d ? d.toISOString() : "",
          time: t
            ? t.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })
            : "",
          author: n.createdByName || "",
          role: n.createdByRole || "",
          shift: pn.period || "",
          chiefComplaints: slateToText(pn.chiefComplaint),
          findings: slateToText(pn.findings),
          additionalRemarks: slateToText(pn.additionalRemarks),
          examination: pn.examination || null,
          vitals: pn.vitals
            ? {
                bp: pn.vitals.bloodPressure || "",
                hr: pn.vitals.pulse || "",
                // TP records °F; downstream displays label temps °C.
                temp:
                  fahrenheitToCelsius(pn.vitals.temperature) != null
                    ? String(fahrenheitToCelsius(pn.vitals.temperature))
                    : "",
                spo2: pn.vitals.spo2 || "",
                rr: pn.vitals.respiratoryRate || "",
              }
            : null,
        };
      });
    }
  );
}

// The nursing portal appends "[Pain] …" and "[Vitals] …" blocks to the observation text. The
// note already shows pain and vitals as their own fields, so only the nurse's own text is kept
// — including its rich-text markup, minus the line breaks left dangling before the first block.
// Only these two markers are cut: a nurse writing "pain in [left] knee" must survive intact.
const APPENDED_BLOCK_RE = /\[(?:Pain|Vitals)\]/i;

function stripAppendedBlocks(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .split(APPENDED_BLOCK_RE)[0]
    .replace(/(\s|&nbsp;|<br\s*\/?>)+$/gi, "")
    .trim();
}

export function fetchNursingProgressNotes(admissionId) {
  return fetchDailyProgressCached(admissionId)
    .then((raw) => {
      const dp = raw?.daily_progress || raw;
      // The shared fetch pulls 50 for the trends; this list previously showed 10 — keep that.
      const notes = (dp?.progress_notes || []).slice(0, 10);
      return notes.map((n) => {
        const v = Array.isArray(n.vitals) ? n.vitals[0] : n.vitals;
        const dt = n.progress_at ? new Date(n.progress_at) : null;
        return {
          id: n.progress_note_id || n.id || "",
          date: dt ? dt.toISOString() : "",
          time: dt
            ? dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })
            : "",
          author: n.recorded_by || "",
          shift: n.shift || "",
          response: (typeof n.response_to_treatment === "string"
            ? n.response_to_treatment
            : n.response_to_treatment?.status) || "",
          pain:
            n.pain_score != null
              ? { score: n.pain_score, location: n.pain_location || "" }
              : null,
          vitals: v
            ? {
                bp: v.bp || "",
                hr: String(v.pulse_per_min ?? ""),
                temp: String(v.temperature_c ?? ""),
                spo2: String(v.spo2_percent ?? ""),
                rr: String(v.resp_rate ?? ""),
              }
            : null,
          clinicalNotes: n.clinical_notes
            ? {
                observation:
                  stripAppendedBlocks(n.clinical_notes.observations) ||
                  n.clinical_notes.observations_text ||
                  "",
                intervention: n.clinical_notes.interventions || "",
                plan: n.clinical_notes.plan || "",
              }
            : null,
          narrative: typeof n.narrative === "string" ? n.narrative : (n.narrative?.narrative || n.narrative?.text || ""),
        };
      });
    });
}

export function fetchNormalizedLabResults(admissionNo) {
  return fetchLabResults(admissionNo).then((raw) => {
    if (!raw) return [];
    const orders = raw.orders || raw.results || (Array.isArray(raw) ? raw : []);
    const labs = [];
    for (const order of orders) {
      const tests = order.tests || order.testResults || [];
      const orderDate = order.orderDate || order.order_date || "";
      for (const test of tests) {
        const params = test.parameters || test.results || [];
        for (const p of params) {
          const interp = (p.interpretation || "").toLowerCase();
          const isAbnormal =
            interp === "low" ||
            interp === "high" ||
            interp === "critical" ||
            interp === "abnormal";
          if (isAbnormal) {
            labs.push({
              name: p.parameterName || p.parameter_name || p.name || "",
              value: String(p.value || p.result || ""),
              unit: p.unit || "",
              flag: interp === "low" ? "low" : "high",
              refRange: p.referenceRange || p.reference_range || p.refRange || "",
              date: orderDate,
            });
          }
        }
      }
    }
    return labs;
  });
}

const toTrendPoint = (dt, { bp, hr, spo2, temp, rr }) => {
  if (!bp && hr == null && spo2 == null && temp == null && rr == null)
    return null;
  return {
    bp: bp,
    hr: hr,
    spo2: spo2,
    temp: temp,
    rr: rr,
    date: dt ? dt.toISOString().split("T")[0] : "",
    time: dt ? dt.toTimeString().slice(0, 5) : "",
    // sort key only — the card consumes date/time
    ts: dt ? dt.getTime() : 0,
  };
};

/**
 * Unit note: only the GenX nursing daily-progress charts temperature in CELSIUS
 * (`temperature_c`). Every TP-side capture (assessments, progress-notes, consultant-notes)
 * records temperature in FAHRENHEIT — convert to °C at ingestion so all downstream
 * display/plotting stays a single °C scale.
 */
export const fahrenheitToCelsius = (f) => {
  const num = Number(f);
  if (f === null || f === undefined || f === "" || isNaN(num)) return null;
  return Math.round(((num - 32) * 5) / 9 * 10) / 10;
};

// TP-side vitals ({pulse, bloodPressure, temperature, spo2, respiratoryRate}) → trend point.
// bloodPressure may be "100/78" or a bare "234" — a bare value is treated as systolic (the
// diastolic series only reads the part after "/"). temperature arrives in °F → stored as °C.
const tpVitalsToPoint = (vitals, ts) => {
  if (!vitals) return null;
  const dt = ts ? new Date(ts) : null;
  return toTrendPoint(dt, {
    bp: String(vitals.bloodPressure || "").trim(),
    hr: Number(vitals.pulse) || null,
    spo2: Number(vitals.spo2) || null,
    temp: fahrenheitToCelsius(vitals.temperature),
    rr: Number(vitals.respiratoryRate) || null,
  });
};

export function fetchGenxConsultantNotes(patientId, admissionId) {
  return api
    .get(
      `/genx2/consultant-notes?patientId=${encodeURIComponent(
        patientId
      )}&admissionId=${encodeURIComponent(admissionId)}`,
      genxConfig()
    )
    .then(unwrap);
}

// Shown in the card's Source popup — only the sources that actually contributed points.
const TREND_SOURCE_META = {
  nursing: { name: "Nursing chart", desc: "Recorded by nursing on the ward" },
  progressNotes: { name: "Progress notes", desc: "Doctor-recorded vitals" },
  assessment: { name: "Admission assessment", desc: "Physical examination vitals" },
  consultant: { name: "Consultant notes", desc: "Consultation vitals" },
};

/**
 * Vital trends merge FOUR sources, ordered by observation time:
 *  - GenX nursing daily-progress notes (nurse-charted vitals, °C)
 *  - TP progress notes (`/progress-notes` — vitals at progressNotes.vitals, °F)
 *  - TP admission assessment (`/assessments` — assessment.physicalExamination.vitals, °F)
 *  - Consultant notes (`/genx2/consultant-notes` — consultationNotes.vitals, °F)
 * `force: true` (the Vital-trends chip click) bypasses the daily-progress TTL cache so every
 * click re-fetches all four fresh. The returned array carries `sourcesUsed` — the subset of
 * TREND_SOURCE_META that actually contributed points.
 */
export function fetchVitalTrends(admissionId, patientId, { force = false } = {}) {
  if (force) dailyProgressCache.delete(String(admissionId));
  const nursingPoints = fetchDailyProgressCached(admissionId)
    .then((raw) => {
      const dp = raw?.daily_progress || raw;
      const notes = dp?.progress_notes || [];
      const points = [];
      for (const note of notes) {
        const vitalsList = Array.isArray(note.vitals)
          ? note.vitals
          : note.vitals
          ? [note.vitals]
          : [];
        for (const v of vitalsList) {
          const ts = v.observed_at || note.progress_at;
          const dt = ts ? new Date(ts) : null;
          const point = toTrendPoint(dt, {
            bp:
              v.bp ||
              (v.systolic_bp != null && v.diastolic_bp != null
                ? v.systolic_bp + "/" + v.diastolic_bp
                : ""),
            hr: Number(v.pulse_per_min ?? v.hr ?? v.pulse) || null,
            spo2: Number(v.spo2_percent ?? v.spo2) || null,
            temp: Number(v.temperature_c ?? v.temp ?? v.temperature) || null,
            rr: Number(v.resp_rate ?? v.respiratory_rate ?? v.rr) || null,
          });
          if (point) points.push(point);
        }
      }
      return points;
    })
    .catch(() => []);

  const tpPoints = patientId
    ? ApiProgressNotes.getProgressNotes({ patientId, admissionId })
        .then((res) => {
          const notes = Array.isArray(res?.data || res) ? res?.data || res : [];
          return notes
            .map((n) =>
              tpVitalsToPoint(
                n?.progressNotes?.vitals,
                n?.progressNotes?.date || n?.progressNotes?.time || n?.createdAt
              )
            )
            .filter(Boolean);
        })
        .catch(() => [])
    : Promise.resolve([]);

  const assessmentPoints = patientId
    ? ApiAssessment.getAssessmentsData({ patientId, admissionId })
        .then((res) => {
          const raw = res?.data !== undefined ? res.data : res;
          const records = Array.isArray(raw) ? raw : raw ? [raw] : [];
          return records
            .map((rec) =>
              tpVitalsToPoint(
                rec?.assessment?.physicalExamination?.vitals,
                rec?.assessment?.time || rec?.assessment?.date || rec?.createdAt
              )
            )
            .filter(Boolean);
        })
        .catch(() => [])
    : Promise.resolve([]);

  const consultantPoints = patientId
    ? fetchGenxConsultantNotes(patientId, admissionId)
        .then((raw) => {
          const records = Array.isArray(raw) ? raw : raw ? [raw] : [];
          return records
            .map((rec) => {
              const cn = rec?.consultationNotes;
              const ts =
                rec?.timestamp ||
                (cn?.date && cn?.time ? cn.date + "T" + cn.time : null) ||
                rec?.createdAt;
              return tpVitalsToPoint(cn?.vitals, ts);
            })
            .filter(Boolean);
        })
        .catch(() => [])
    : Promise.resolve([]);

  // Newest first — the trends card reverses to chronological before plotting.
  return Promise.all([
    nursingPoints,
    tpPoints,
    assessmentPoints,
    consultantPoints,
  ]).then(([nursing, tp, assessment, consultant]) => {
    const merged = [...nursing, ...tp, ...assessment, ...consultant].sort(
      (a, b) => (b.ts || 0) - (a.ts || 0)
    );
    merged.sourcesUsed = [
      ["nursing", nursing],
      ["progressNotes", tp],
      ["assessment", assessment],
      ["consultant", consultant],
    ]
      .filter(([, points]) => points.length > 0)
      .map(([key]) => TREND_SOURCE_META[key]);
    return merged;
  });
}

// Doctors also chart fluid balance in consultant notes, so the card shows those alongside the
// nursing record. Only notes that actually carry a reading are kept, newest first.
export function fetchConsultantFluidBalance(patientId, admissionId) {
  return ApiConsultantNotes.getConsultantNotes({ patientId, admissionId })
    .then((res) => {
      const list = res?.data || res || [];
      if (!Array.isArray(list)) return [];
      return list
        .map((note) => {
          const cn = note.consultationNotes || {};
          const fb = cn.fluidBalance || {};
          const intake = toFiniteNumber(fb.fluidInput);
          const output = toFiniteNumber(fb.fluidOutput);
          const balance = toFiniteNumber(fb.balance);
          if (intake == null && output == null && balance == null) return null;
          return {
            id: note._id || note.id || "",
            // The typed clinical date/time is what the consultant-notes screen shows; the
            // root timestamp is only the fallback when a note predates those fields.
            recordedAt:
              cn.date && cn.time
                ? `${cn.date}T${cn.time}`
                : note.timestamp || note.createdAt || "",
            totalIntake: intake ?? 0,
            totalOutput: output ?? 0,
            net: balance != null ? balance : (intake ?? 0) - (output ?? 0),
            recordedBy: note.createdByName || "",
            recordedByRole: note.createdByRole || "",
          };
        })
        .filter(Boolean)
        .sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt));
    })
    .catch(() => []);
}

export function fetchFluidBalanceNormalized(admissionId, patientId) {
  return Promise.all([
    fetchFluidBalance(admissionId),
    patientId ? fetchConsultantFluidBalance(patientId, admissionId) : Promise.resolve([]),
  ]).then(([raw, consultantEntries]) => {
    const entries = raw?.entries || (Array.isArray(raw) ? raw : []);
    // A patient can have consultant-charted fluids with no nursing record at all.
    if (entries.length === 0) {
      return consultantEntries.length > 0 ? { consultantEntries } : null;
    }
    const latest = entries[0];
    return {
      consultantEntries,
      totalIntake: latest.total_intake_ml ?? latest.total_intake ?? 0,
      totalOutput: latest.total_output_ml ?? latest.total_output ?? 0,
      ivFluids: latest.iv_fluids_ml ?? latest.iv_fluids ?? null,
      oral: latest.oral_ml ?? latest.oral ?? null,
      enteralFeeds: latest.enteral_feeds_ml ?? null,
      bloodProducts: latest.blood_products_ml ?? null,
      urine: latest.urine_ml ?? latest.urine ?? null,
      drain: latest.drains_ml ?? latest.drains ?? null,
      net: latest.net_ml ?? null,
      creatinine: latest.creatinine ?? null,
      sodium: latest.sodium ?? null,
      potassium: latest.potassium ?? null,
      // recorded_at is an IST wall clock wearing a "Z" — read it as local, not UTC.
      recordedAt: asLocalWallClock(latest.recorded_at || latest.recordedAt || ""),
      entries: entries,
    };
  });
}
