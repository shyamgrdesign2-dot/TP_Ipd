/**
 * Pure presentation helpers of the v2 Discharge Summary editor (owner: discharge-editor).
 * No form state lives here; values are only converted into the SAME shape the legacy antd
 * controls handed to the shared controllers, so redux and the save payload stay byte-identical.
 *
 * visibleSections(items)   what the legacy remote LayoutWithMenu showed for modelData (a section
 *                          shows when enabled !== false and it has no children or at least one
 *                          enabled child; disabled children are dropped before renderSection).
 * toDayjs(date)            DateField hands back a JS Date; the legacy antd DatePicker handed a
 *                          dayjs. Same instant, same day.
 * antdDateString(date)     antd DatePicker's default dateString ("YYYY-MM-DD", or "" on clear).
 * doctorOption / doctorOptionsArg   the legacy antd Select option shape for a doctor
 *                          ({ key: JSON.stringify(item), value: item.name }) and the `options`
 *                          argument antd handed onChange for the selected values.
 * patientLineOf(...)       "Name (F, 18Y)" for the page subtitle, or null.
 */
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import moment from "moment";
import { cleanCopy, formatPatient } from "../../kit";

dayjs.extend(customParseFormat);

export const EDITOR_TITLE = "Discharge Summary";
export const CUSTOMISE_LABEL = "Customise";
export const SAVE_LABEL = "Save";
export const SAVING_LABEL = "Saving...";

/** Legacy BackConfirmationModal copy, verbatim (the <br /> becomes a space). */
export const BACK_DIALOG = Object.freeze({
  title: "You may lose your data",
  description: "Are you sure you want to leave? You will lose your unsaved data.",
  confirmLabel: "Yes Leave",
  cancelLabel: "No, Stay",
});

/** Legacy customisation drawer copy, verbatim. */
export const CUSTOMISE_DRAWER = Object.freeze({
  title: "Customise Your Form",
  defaultLabel: "Default Settings",
  saveLabel: "Save",
});

/** Legacy GenericCard / button labels, verbatim. */
export const LABELS = Object.freeze({
  addEditPhysicalExamination: "Add/Edit Physical Examination",
  addEditPresentingComplaints: "Add/Edit Presenting Complaints",
  addNewOtNotes: "Add New OT Notes",
  dateOfDischarge: "Date of Discharge",
  followUp: "Follow-up",
  followUpDoctor: "Follow Up Doctor Name",
  followUpPlaceholder: "e.g. 3 Days",
  followUpDoctorPlaceholder: "Select Follow Up Doctor",
  dischargeDatePlaceholder: "DD/MM/YYYY",
  followUpDatePlaceholder: "YYYY MMM D",
  additionalNotes: "Additional Notes",
  patientInfoFallback: "patient info",
});

/**
 * Legacy DrawerWrapper (Physical Examination, Functional Assessment, Presenting Complaints):
 * header "Add <title>", a Save button and the disclaimer banner text, verbatim.
 */
export const LINKED_DRAWER = Object.freeze({
  titleOf: (title) => `Add ${title}`,
  saveLabel: "Save",
  disclaimerOf: (title, sectionFrom = "Admission Assessment Form") =>
    `This ${title} section in the Discharge Summary is directly linked with the ${sectionFrom}. If you add or edit details here, the same changes will be automatically updated there!`,
  disclaimerLabel: "Disclaimer:",
});

/** Legacy SurgeriesPerformed empty copy (the leading "-" is legacy text). */
export const SURGERIES_EMPTY = "-No OT notes available. Once you start adding OT notes, the surgery name & date will automatically show here.";

export function visibleSections(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => {
      if (!item) return false;
      const enabled = item.enabled !== false;
      const kids = Array.isArray(item.children) ? item.children.filter((c) => c?.enabled !== false) : [];
      return enabled && (!item.children?.length || kids.length > 0);
    })
    .map((item) => ({
      ...item,
      children: Array.isArray(item.children) ? item.children.filter((c) => c?.enabled !== false) : item.children,
    }));
}

export const toDayjs = (date) => (date == null ? null : dayjs(date));

export const antdDateString = (date) => (date == null ? "" : dayjs(date).format("YYYY-MM-DD"));

/** A "D MMM YYYY" string held in redux as a JS Date for the DateField (display only). */
export const displayDateToDate = (value, format = "D MMM YYYY") => {
  if (!value) return null;
  const d = dayjs(value, format);
  return d.isValid() ? d.toDate() : null;
};

/** Legacy FollowUp: the calculated date line under the interval ("dddd, Do MMMM YYYY"). */
export const followUpLongDate = (date, format = "D MMM YYYY") => moment(date, format).format("dddd, Do MMMM YYYY");

export const doctorLabel = (item) => `${item?.name ?? ""}${item?.speciality ? ` (${item.speciality})` : ""}`;

export const doctorOption = (item) => ({ key: JSON.stringify(item), value: item.name, label: doctorLabel(item) });

/** The `options` antd passed to onChange(values, options) for the selected values. */
export const doctorOptionsArg = (values, doctorsList) => {
  const options = (doctorsList || []).map(doctorOption);
  return (values || []).map((value) => options.find((o) => o.value === value) || {});
};

/** Display options: the fetched list, plus selected doctors the list no longer holds (display only). */
export const doctorDisplayOptions = (doctorsList, selected) => {
  const seen = new Set();
  const out = [];
  (doctorsList || []).forEach((item) => {
    if (item?.name == null || seen.has(item.name)) return;
    seen.add(item.name);
    out.push({ value: item.name, label: doctorLabel(item) });
  });
  (selected || []).forEach((doc) => {
    const name = doc?.name ?? doc;
    if (name == null || seen.has(name)) return;
    seen.add(name);
    out.push({ value: name, label: typeof doc === "object" ? doctorLabel(doc) : String(name) });
  });
  return out;
};

export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({ name, gender: d.gender || patientData?.pm_gender, age: d.age ?? patientData?.ageYears });
}

/** Legacy FilledByCard of the editor header: "Being filled by" until the record has createdAt. */
export function filledByOf(details) {
  if (!details?.createdByName) return null;
  return {
    label: details.createdAt ? "Filled By:" : "Being Filled By:",
    author: cleanCopy(details.createdByName || ""),
    role: cleanCopy(details.createdByRole || ""),
    time: details.createdAt || "",
  };
}
