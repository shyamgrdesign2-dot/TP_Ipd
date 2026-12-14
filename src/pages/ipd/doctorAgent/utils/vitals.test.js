import { getAlertTier } from "../engine/alertEngine";
import { normalizeVitals, normalizeWardVitals } from "./vitals";

const genxLatestVitalsResponse = {
  patient: {
    patient_id: "165395",
    admission_id: "163",
    uhid: "UHID20260716000002",
    admission_no: "ADM20260716001",
  },
  vitals: {
    vital_id: "69",
    progress_note_id: "93",
    observed_at: "2026-07-23T17:51:00.000Z",
    temperature_c: 39,
    pulse_per_min: 78,
    respiratory_rate: 19,
    systolic_bp: 120,
    diastolic_bp: 80,
    bp: "120/80",
    spo2_percent: 99,
    pain_score: 6,
    remarks: "Wound: left palm; testtttt",
  },
};

describe("doctor agent vitals normalization", () => {
  it("unwraps and maps the GenX latest nursing vitals response", () => {
    expect(normalizeVitals(genxLatestVitalsResponse)).toEqual(
      expect.objectContaining({
        systolicBP: 120,
        diastolicBP: 80,
        heartRate: 78,
        spO2: 99,
        temperature: 39,
        respiratoryRate: 19,
        painScore: 6,
        recordedAt: "2026-07-23T17:51:00.000Z",
        remarks: "Wound: left palm; testtttt",
      })
    );
  });

  it("maps the same response into the ward card vital shape", () => {
    expect(normalizeWardVitals(genxLatestVitalsResponse)).toEqual(
      expect.objectContaining({
        systolic: 120,
        diastolic: 80,
        hr: 78,
        spo2: 99,
        temp: 39,
        rr: 19,
        pain: 6,
        observed_at: "2026-07-23T17:51:00.000Z",
      })
    );
  });

  it("does not classify absent values as critical", () => {
    expect(normalizeVitals({ patient: {}, vitals: { observed_at: "2026-07-23T17:51:00.000Z" } })).toBeNull();
    expect(getAlertTier("vitals", { patient: {}, vitals: { observed_at: "2026-07-23T17:51:00.000Z" } })).toBe("stable");
  });

  it("uses available values from bp strings when split BP fields are absent", () => {
    expect(normalizeVitals({ bp: "118/76", pulse: "72", spo2: "98" })).toEqual(
      expect.objectContaining({
        systolicBP: 118,
        diastolicBP: 76,
        heartRate: 72,
        spO2: 98,
      })
    );
  });
});
