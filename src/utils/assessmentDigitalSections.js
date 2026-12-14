// Digitized admission assessment, grouped the same way as the typed form.
// Only filled values are returned, so empty typed sections stay off the page.
import {
  calendarPartForKey,
  formatCalendarDate,
  imageSrcOf,
  isImageSrc,
  isUnitKey,
  labelFor as schemaLabelFor,
  sectionTitleFor,
  unitFor,
  withUnit,
} from "../pages/ipd/tabRx/utils/digitizedDisplay";

const LABELS = {
  informant: "Informant",
  topInformant: "Informant",
  presentingComplaints: "Presenting Complaints",
  currentMedications: "Current Medications",
  medications: "Current Medications",
  labResults: "Lab Results",
  investigations: "Lab Results",
  pastMedicalHistory: "Past Medical History",
  obstetricHistory: "Obstetric History",
  gyneacHistory: "Gynaec History",
  gynecHistory: "Gynaec History",
  pulse: "Pulse",
  bloodPressure: "Blood Pressure",
  temperature: "Temperature",
  spo2: "SpO2",
  respiratoryRate: "Respiratory Rate",
  weight: "Weight",
  height: "Height",
  generalRBS: "General RBS",
  generalRbs: "General RBS",
  bedActivity: "Bed Activity",
  sitting: "Sitting",
  standing: "Standing",
  ambulation: "Ambulation",
  stairClimbing: "Stair Climbing",
  bedSoreOnAdmission: "Bed Sore on Admission",
  date: "Date",
  time: "Time",
};

const UNITS = {
  pulse: "/min",
  bloodPressure: " mmHg",
  temperature: "°F",
  spo2: "%",
  respiratoryRate: " breaths/min",
  weight: "Kg",
  height: "cms",
  generalRBS: " mg/dl",
  generalRbs: " mg/dl",
};

const SKIP = new Set([
  "isDigitized",
  "isWritten",
  "createdByName",
  "createdByRole",
  "period",
  "filledBy",
  "smartIpdFiles",
  "smartIpdUuid",
  "prescoTemplateId",
  "pageMetadata",
  "ocrData",
  "reviewedData",
  "writtenPageUrls",
  "displayMeta",
  "_id",
  "id",
]);

const labelFor = (key, meta) => schemaLabelFor(key, meta, LABELS);

const hasValue = (value) => {
  if (value == null || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
};

export const displayText = (value, meta, key) => {
  if (!hasValue(value)) return "";
  if (isImageSrc(value)) return "";
  if (typeof value === "string") return formatCalendarDate(value, calendarPartForKey(key));
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item == null || item === "") return "";
        if (isImageSrc(item)) return "";
        if (typeof item === "string") return formatCalendarDate(item, calendarPartForKey(key));
        if (typeof item === "number") return String(item);
        if (typeof item === "object") {
          if (imageSrcOf(item) && !item.title && !item.name && !item.text) return "";
          if (item.text && !isImageSrc(item.text)) return String(item.text);
          const name = item.name || item.title;
          if (name) {
            const rest = Object.entries(item)
              .filter(
                ([key, part]) =>
                  key !== "name" &&
                  key !== "title" &&
                  !isUnitKey(key) &&
                  !isImageSrc(part) &&
                  hasValue(part)
              )
              .map(([partKey, part]) => `${labelFor(partKey, meta)}: ${displayText(part, meta, partKey)}`)
              .filter(Boolean)
              .join(" | ");
            return rest ? `${name} | ${rest}` : String(name);
          }
          return Object.entries(item)
            .filter(([key, part]) => !isUnitKey(key) && !isImageSrc(part) && hasValue(part))
            .map(([partKey, part]) => displayText(part, meta, partKey))
            .filter(Boolean)
            .join(" ");
        }
        return "";
      })
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "object") {
    if (imageSrcOf(value) && !value.title && !value.name) {
      const rest = { ...value };
      delete rest.image;
      delete rest.drawing;
      delete rest.signature;
      delete rest.src;
      delete rest.dataUrl;
      const extra = displayText(rest, meta);
      return extra;
    }
    if ("title" in value && "value" in value && !value.name) {
      if (value.value === 0 || value.value === "0") return "";
      return String(value.title);
    }
    if (value.title || value.name) {
      const name = value.name || value.title;
      const rest = Object.entries(value)
        .filter(
          ([key, item]) =>
            key !== "name" &&
            key !== "title" &&
            !SKIP.has(key) &&
            !isUnitKey(key) &&
            !isImageSrc(item) &&
            hasValue(item)
        )
        .map(([key, item]) => `${labelFor(key, meta)}: ${displayText(item, meta)}`)
        .filter((line) => !line.endsWith(": "))
        .join(" | ");
      return rest ? `${name} | ${rest}` : String(name);
    }
    return Object.entries(value)
      .filter(([key, item]) => !SKIP.has(key) && !isUnitKey(key) && !isImageSrc(item) && hasValue(item))
      .map(([key, item]) => `${labelFor(key, meta)}: ${displayText(item, meta)}`)
      .filter((line) => !line.endsWith(": "))
      .join(" | ");
  }
  return "";
};

const linesFrom = (bag, { skip = [], meta } = {}) => {
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return [];
  const skipped = new Set(skip);
  return Object.entries(bag)
    .filter(
      ([key, value]) =>
        !skipped.has(key) && !SKIP.has(key) && !isUnitKey(key) && hasValue(value)
    )
    .map(([key, value]) => {
      const image = imageSrcOf(value);
      const text = withUnit(
        displayText(value, meta, key),
        unitFor(key, bag[`${key}__unit`], meta, UNITS)
      );
      if (!text && !image) return null;
      return {
        key,
        label: labelFor(key, meta),
        text,
        image,
      };
    })
    .filter(Boolean);
};

/**
 * @param {object} body - assessment bag after toTypedBody
 * @returns {{ dateTime: Array<{label: string, text: string}>, sections: Array }}
 */
export const assessmentDigitalSections = (body = {}) => {
  const meta = body?.displayMeta || null;
  const dateTime = ["date", "time"]
    .filter((key) => hasValue(body[key]) && !isImageSrc(body[key]))
    .map((key) => ({ label: labelFor(key, meta), text: displayText(body[key], meta, key) }));

  const sections = [];

  const exam = body.physicalExamination;
  const groups = [];
  const vitals = linesFrom(exam?.vitals, { meta });
  if (vitals.length) groups.push({ id: "vitals", title: "Vitals", lines: vitals });
  const examination = linesFrom(exam?.examination || exam?.generalExamination, { meta });
  if (examination.length) {
    groups.push({ id: "generalExamination", title: "General Examination", lines: examination });
  }
  const others = displayText(exam?.others, meta);
  if (others) groups.push({ id: "others", title: "Others", lines: [{ key: "others", label: "Others", text: others }] });
  if (groups.length) {
    sections.push({ id: "physicalExamination", title: "Physical Examination", groups });
  }

  const functional = linesFrom(body.functionalAssessment, {
    skip: ["others", "referredToPhysiotherapyForReview"],
    meta,
  });
  if (functional.length) {
    sections.push({
      id: "functionalAssessment",
      title: "Functional Assessment",
      groups: [{ id: "assessment", title: "Assessment", lines: functional }],
    });
  }

  const info = linesFrom(body.basicInfo, { skip: ["informant"], meta });
  if (info.length) {
    sections.push({ id: "basicInfo", title: "Basic Info", lines: info });
  }

  const known = new Set([
    ...SKIP,
    "date",
    "time",
    "basicInfo",
    "physicalExamination",
    "functionalAssessment",
  ]);
  Object.entries(body).forEach(([key, value]) => {
    if (known.has(key) || isUnitKey(key) || !hasValue(value)) return;
    const lines = linesFrom(value, { meta });
    const text = lines.length ? "" : displayText(value, meta, key);
    const image = lines.length ? null : imageSrcOf(value);
    if (!lines.length && !text && !image) return;
    sections.push({
      id: key,
      title: sectionTitleFor(key, meta),
      lines: lines.length
        ? lines
        : [{ key, label: sectionTitleFor(key, meta), text, image }],
    });
  });

  return { dateTime, sections };
};
