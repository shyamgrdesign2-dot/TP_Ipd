import { ALERT_TIERS } from "../constants";
import { normalizeVitals, toFiniteNumber } from "../utils/vitals";

const { CRITICAL, WARNING, STABLE } = ALERT_TIERS;

function vitalsAlert(data) {
  const latest = normalizeVitals(data);
  if (!latest) return STABLE;

  const sys = toFiniteNumber(latest.systolicBP);
  const hr = toFiniteNumber(latest.heartRate);
  const temp = toFiniteNumber(latest.temperature);
  const spo2 = toFiniteNumber(latest.spO2);

  if (sys !== null && (sys > 180 || sys < 90)) return CRITICAL;
  if (hr !== null && (hr > 120 || hr < 50)) return CRITICAL;
  if (temp !== null && temp > 39) return CRITICAL;
  if (spo2 !== null && spo2 < 90) return CRITICAL;

  if (sys !== null && (sys > 140 || sys < 100)) return WARNING;
  if (hr !== null && (hr > 100 || hr < 60)) return WARNING;
  if (temp !== null && temp > 38) return WARNING;
  if (spo2 !== null && spo2 < 94) return WARNING;

  return STABLE;
}

function bloodSugarAlert(data) {
  if (!data) return STABLE;

  const readings = Array.isArray(data) ? data : [data];
  const latest = readings[0];
  if (!latest) return STABLE;

  const value = Number(latest.bloodSugar ?? latest.blood_sugar ?? latest.value ?? 0);

  if (value > 300 || value < 70) return CRITICAL;
  if (value > 200) return WARNING;

  return STABLE;
}

function painAlert(data) {
  if (!data) return STABLE;

  const latest = Array.isArray(data) ? data[0] : data;
  if (!latest) return STABLE;

  const score = Number(latest.painScore ?? latest.pain_score ?? latest.score ?? 0);

  if (score >= 7) return CRITICAL;
  if (score >= 4) return WARNING;

  return STABLE;
}

function riskScoresAlert(data) {
  if (!data) return STABLE;

  const latest = Array.isArray(data) ? data[0] : data;
  if (!latest) return STABLE;

  const braden = Number(latest.bradenScore ?? latest.braden_score ?? latest.braden ?? 999);
  const fall = Number(latest.fallScore ?? latest.fall_score ?? latest.fall ?? 0);

  if (braden <= 12) return CRITICAL;
  if (fall >= 45) return CRITICAL;

  if (braden <= 15) return WARNING;
  if (fall >= 25) return WARNING;

  return STABLE;
}

/**
 * Get the alert tier for a section based on its data.
 * @param {"vitals"|"mar"|"fluid"|"bloodSugar"|"riskScores"|"nursingNotes"|"pain"} sectionKey
 * @param {*} data - raw API response data
 * @returns {"critical"|"warning"|"stable"}
 */
export function getAlertTier(sectionKey, data) {
  switch (sectionKey) {
    case "vitals":
      return vitalsAlert(data);
    case "bloodSugar":
      return bloodSugarAlert(data);
    case "pain":
      return painAlert(data);
    case "riskScores":
      return riskScoresAlert(data);
    case "mar":
    case "fluid":
    case "nursingNotes":
    default:
      return STABLE;
  }
}
