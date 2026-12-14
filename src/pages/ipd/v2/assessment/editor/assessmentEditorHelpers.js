/**
 * Pure presentation helpers of the v2 Admission Assessment editor (owner: assessment-editor).
 * No form state lives here: values are only converted into the SAME shape the legacy controls
 * handed to the shared controller, so redux and the save payload stay byte-identical.
 *
 * visibleSections(items)  the sections (and children) the legacy remote LayoutWithMenu showed
 *                         for `assessments` (pm-storybook-ui LayoutWithMenu.jsx: a section shows
 *                         when enabled !== false and it has no children or at least one enabled
 *                         child; disabled children are dropped before renderSection gets them).
 * timePeriodOf(value)     the remote FilledByCard getTimePeriod rule (pm-storybook-ui utils.js):
 *                         04:00-11:59 Morning, 12:00-16:59 Afternoon, 17:00-20:59 Evening, else Night.
 * dateOnBase(date, base)  the antd DatePicker pick: the picked day on the base's time of day, as
 *                         a dayjs (legacy FilledByCard handed setFilledDate a dayjs).
 * timeOnBase(hhmm, base)  the antd TimePicker pick: hour and minute set on the base value
 *                         (date, seconds and milliseconds kept), as a dayjs.
 * patientLineOf(...)      "Name (F, 18Y)" for the page subtitle, or null.
 */
import dayjs from "dayjs";
import { formatPatient } from "../../kit";

export const EDITOR_TITLE = "Admission Assessment";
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

const toMinutes = (h, m) => h * 60 + m;

export function timePeriodOf(input) {
  let minutes;
  if (input && typeof input.hour === "function" && typeof input.minute === "function") {
    minutes = toMinutes(Number(input.hour()), Number(input.minute()));
  } else if (input instanceof Date) {
    minutes = toMinutes(input.getHours(), input.getMinutes());
  } else if (typeof input === "string") {
    const [hStr = "0", mStr = "0"] = input.split(":");
    minutes = toMinutes(Number(hStr), Number(mStr));
  } else if (typeof input === "number") {
    minutes = input;
  } else {
    const now = new Date();
    minutes = toMinutes(now.getHours(), now.getMinutes());
  }
  if (minutes >= toMinutes(4, 0) && minutes <= toMinutes(11, 59)) return "Morning";
  if (minutes >= toMinutes(12, 0) && minutes <= toMinutes(16, 59)) return "Afternoon";
  if (minutes >= toMinutes(17, 0) && minutes <= toMinutes(20, 59)) return "Evening";
  return "Night";
}

const baseOf = (base) => {
  const d = base == null ? null : dayjs(base);
  return d && d.isValid() ? d : dayjs();
};

export function dateOnBase(date, base) {
  if (date == null) return null;
  const picked = dayjs(date);
  if (!picked.isValid()) return null;
  return baseOf(base).year(picked.year()).month(picked.month()).date(picked.date());
}

export function timeOnBase(hhmm, base) {
  if (hhmm == null || hhmm === "") return null;
  const [h, m] = String(hhmm).split(":").map((part) => Number(part));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return baseOf(base).hour(h).minute(m);
}

export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({ name, gender: d.gender || patientData?.pm_gender, age: d.age ?? patientData?.ageYears });
}

/** Display date for a value the controller holds (Date or dayjs); null stays null. */
export const asDate = (value) => {
  if (value == null) return null;
  const d = dayjs(value);
  return d.isValid() ? d.toDate() : null;
};
