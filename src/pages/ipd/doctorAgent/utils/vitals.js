export function firstPresent(...values) {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return null;
}

export function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeNumeric(value) {
  const number = toFiniteNumber(value);
  return number !== null ? number : value;
}

function getLatestVitalsRecord(raw) {
  if (!raw) return null;
  const rec = Array.isArray(raw) ? raw[0] : raw;
  if (!rec) return null;

  if (rec.vitals) return getLatestVitalsRecord(rec.vitals);
  if (rec.latestVitals) return getLatestVitalsRecord(rec.latestVitals);
  if (rec.latest_vitals) return getLatestVitalsRecord(rec.latest_vitals);

  return rec;
}

function parseBp(rawBp) {
  if (!rawBp || typeof rawBp !== "string") {
    return { systolic: null, diastolic: null };
  }

  const [systolic, diastolic] = rawBp.split("/");
  return {
    systolic: toFiniteNumber(systolic),
    diastolic: toFiniteNumber(diastolic),
  };
}

export function normalizeVitals(raw) {
  const rec = getLatestVitalsRecord(raw);
  if (!rec) return null;

  const bp = parseBp(firstPresent(rec.bp, rec.bloodPressure, rec.blood_pressure));
  const gcsRaw = rec.gcs || rec.GCS || null;
  const gcs = gcsRaw
    ? {
        eye: toFiniteNumber(gcsRaw.eye ?? gcsRaw.e),
        verbal: toFiniteNumber(gcsRaw.verbal ?? gcsRaw.v),
        motor: toFiniteNumber(gcsRaw.motor ?? gcsRaw.m),
      }
    : null;

  const normalized = {
    systolicBP: normalizeNumeric(
      firstPresent(rec.systolicBP, rec.systolic_bp, rec.systolic, rec.sys, bp.systolic)
    ),
    diastolicBP: normalizeNumeric(
      firstPresent(rec.diastolicBP, rec.diastolic_bp, rec.diastolic, rec.dia, bp.diastolic)
    ),
    heartRate: normalizeNumeric(
      firstPresent(rec.heartRate, rec.heart_rate, rec.pulse_per_min, rec.pulse, rec.hr)
    ),
    spO2: normalizeNumeric(
      firstPresent(rec.spO2, rec.spo2Percent, rec.spo2_percent, rec.spo2)
    ),
    temperature: normalizeNumeric(
      firstPresent(rec.temperature, rec.temperatureC, rec.temperature_c, rec.temp)
    ),
    respiratoryRate: normalizeNumeric(
      firstPresent(rec.respiratoryRate, rec.respiratory_rate, rec.resp_rate, rec.rr)
    ),
    painScore: normalizeNumeric(
      firstPresent(rec.painScore, rec.pain_score, rec.pain)
    ),
    bloodGlucose: normalizeNumeric(
      firstPresent(rec.bloodGlucose, rec.blood_glucose, rec.rbs)
    ),
    weight: normalizeNumeric(firstPresent(rec.weight)),
    height: normalizeNumeric(firstPresent(rec.height)),
    gcs: gcs,
    mews: normalizeNumeric(firstPresent(rec.mews, rec.MEWS)),
    fio2: firstPresent(rec.fio2, rec.FiO2, rec.fi_o2),
    oxygenDevice: firstPresent(rec.oxygenDevice, rec.oxygen_device),
    recordedAt: firstPresent(
      rec.recordedAt,
      rec.recorded_at,
      rec.observed_at,
      rec.createdAt,
      rec.created_at,
      rec.timestamp
    ),
    recordedBy: firstPresent(rec.recordedBy, rec.recorded_by, rec.nurse, rec.createdBy),
    remarks: firstPresent(rec.remarks, rec.remark),
  };

  const hasVitalValue = [
    normalized.systolicBP,
    normalized.diastolicBP,
    normalized.heartRate,
    normalized.spO2,
    normalized.temperature,
    normalized.respiratoryRate,
    normalized.painScore,
  ].some((value) => value !== null && value !== undefined && value !== "");

  return hasVitalValue ? normalized : null;
}

export function normalizeWardVitals(raw) {
  const vitals = normalizeVitals(raw);
  if (!vitals) return null;

  return {
    systolic: vitals.systolicBP,
    diastolic: vitals.diastolicBP,
    hr: vitals.heartRate,
    spo2: vitals.spO2,
    temp: vitals.temperature,
    rr: vitals.respiratoryRate,
    pain: vitals.painScore,
    observed_at: vitals.recordedAt,
  };
}
