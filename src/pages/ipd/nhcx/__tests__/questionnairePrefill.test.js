const {
  toIstWire,
  collectAnswersByQuestion,
  fillEmptyQuestionnaireAnswers,
  syncQuestionAnswer,
} = require("../integration/nhcxHelpers");

const admissionCard = [{
  id: "200001",
  items: [
    { link_id: "1", question: "Admission Date *" },
    { link_id: "2", question: "Surgery/Treatment Start Date *" },
    { link_id: "3", question: "Admission Type *" },
    { link_id: "4", question: "Medico Legal Case *" },
  ],
}];

describe("NHCX admission questionnaire prefill", () => {
  it("stores date-time values to the minute", () => {
    expect(toIstWire("2026-05-20T15:19:45.123+05:30")).toBe("2026-05-20T15:19:00.000+05:30");
    expect(toIstWire("2026-05-20T15:19")).toBe("2026-05-20T15:19:00.000+05:30");
  });

  it("copies admission details already answered above into an empty card", () => {
    const filled = [{
      id: "100001",
      items: admissionCard[0].items,
    }];
    const known = collectAnswersByQuestion(filled, {
      100001: {
        1: "2026-05-20T15:19:45.000+05:30",
        2: "2026-05-21T09:05:12.000+05:30",
        3: "Planned",
        4: "No",
      },
    });
    const next = fillEmptyQuestionnaireAnswers(admissionCard, {}, known);
    expect(next["200001"]["1"]).toBe("2026-05-20T15:19:00.000+05:30");
    expect(next["200001"]["2"]).toBe("2026-05-21T09:05:00.000+05:30");
    expect(next["200001"]["3"]).toBe("Planned");
    expect(next["200001"]["4"]).toBe("No");
  });

  it("follows the admission date field until the questionnaire date is edited", () => {
    const first = syncQuestionAnswer(admissionCard, {}, {
      pattern: /admission date/,
      value: "2026-05-20T15:19:00.000+05:30",
      previous: "",
    });
    expect(first["200001"]["1"]).toBe("2026-05-20T15:19:00.000+05:30");
    const edited = {
      200001: { 1: "2026-05-22T08:00:00.000+05:30" },
    };
    const kept = syncQuestionAnswer(admissionCard, edited, {
      pattern: /admission date/,
      value: "2026-05-20T16:00:00.000+05:30",
      previous: "2026-05-20T15:19:00.000+05:30",
    });
    expect(kept["200001"]["1"]).toBe("2026-05-22T08:00:00.000+05:30");
  });
});
