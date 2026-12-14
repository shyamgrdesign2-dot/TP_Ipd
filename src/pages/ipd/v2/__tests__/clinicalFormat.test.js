import { isRecordedAllergy, orderClinicalLines } from "../kit/clinicalFormat";

describe("clinical display conventions", () => {
  test("vitals come first in Temp, Pulse, Resp, BP, SpO2 order; the rest keep their order", () => {
    const lines = ["Pallor", "Pulse", "BP", "Hydration", "Temp", "Spo2", "RR", "Sitting"].map((label) => ({ label }));
    expect(orderClinicalLines(lines).map((l) => l.label)).toEqual([
      "Temp", "Pulse", "RR", "BP", "Spo2", "Pallor", "Hydration", "Sitting",
    ]);
  });

  test("lines without vitals are untouched", () => {
    const lines = [{ label: "Chief Complaint" }, { label: "Informant" }];
    expect(orderClinicalLines(lines)).toEqual(lines);
  });

  test("only a recorded allergy is flagged", () => {
    expect(isRecordedAllergy("Known Allergies", "Fish, Soy products")).toBe(true);
    ["No", "Nil", "None", "NKDA", "N/A", "-", "No known allergies", ""].forEach((value) =>
      expect(isRecordedAllergy("Known Allergies", value)).toBe(false),
    );
    expect(isRecordedAllergy("Medication", "Dolo 650")).toBe(false);
  });
});
