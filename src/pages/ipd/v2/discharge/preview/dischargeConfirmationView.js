/**
 * dischargeConfirmationView: display copy of the discharge details drawer for the v2 view, taken
 * VERBATIM from the legacy JSX ternaries of DischargeConfirmationModal.jsx (git HEAD 69d3d75dc,
 * lines 393-421 title / save label, 425-430 and 456-461 date / time labels) and the legacy
 * DrawerWrapper title prefix ("Add "), plus the picker value glue. Display only; no behaviour.
 *
 * `flow` = { apiToCall, isIntimationFlow, isEditDischargeDetailsFlow, isInitiateFlow,
 *            isDischargeDetailsFlow } from useDischargeConfirmationController.
 */
import { isValidElement } from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

/** The DS time picker's value format. */
export const PICKER_TIME_FORMAT = "HH:mm";

/**
 * DS DatePicker pick (JS Date) -> the string the legacy onChange stored:
 * legacy `date ? date.format(dateDisplayFormat) : null` on the antd dayjs value.
 */
export const toStoredDate = (date, dateDisplayFormat) =>
  date ? dayjs(date).format(dateDisplayFormat) : null;

/**
 * DS time picker pick ("HH:mm") -> the string the legacy onChange stored:
 * legacy `time ? time.format(timeFormat) : null` on the antd dayjs value.
 */
export const toStoredTime = (time, timeFormat) =>
  time ? dayjs(time, PICKER_TIME_FORMAT).format(timeFormat) : null;

/** Stored time (any shape parseDateValue accepts, already parsed to dayjs) -> picker "HH:mm". */
export const toPickerTime = (parsed) =>
  parsed && parsed.isValid() ? parsed.format(PICKER_TIME_FORMAT) : null;

/** The DrawerWrapper `title` prop of the legacy drawer (before its "Add " prefix). */
export const confirmationTitleProp = ({ isIntimationFlow, isEditDischargeDetailsFlow, isInitiateFlow }) =>
  isIntimationFlow
    ? "Intimate Discharge Details"
    : isEditDischargeDetailsFlow
    ? "Edit Discharge Details"
    : isInitiateFlow
    ? "Intimate Discharge"
    : "Discharge Details";

/** What the legacy DrawerWrapper header shows: `Add ${title}`. */
export const confirmationDrawerTitle = (flow) => `Add ${confirmationTitleProp(flow)}`;

/** The legacy saveButtonText per flow. */
export const confirmationSaveLabel = ({ apiToCall, isIntimationFlow, isEditDischargeDetailsFlow, isInitiateFlow }) =>
  isIntimationFlow
    ? "Continue"
    : isEditDischargeDetailsFlow
    ? "Save Changes"
    : isInitiateFlow
    ? "Intimate Discharge"
    : apiToCall === "markPatientAsDischarged"
    ? "Discharge"
    : "Send Summary for Approval";

export const dateFieldLabel = ({ isIntimationFlow, isDischargeDetailsFlow }) =>
  isIntimationFlow
    ? "Intimation Date"
    : isDischargeDetailsFlow
    ? "Planned Discharge Date"
    : "Discharge Date";

export const timeFieldLabel = ({ isIntimationFlow, isDischargeDetailsFlow }) =>
  isIntimationFlow
    ? "Intimation Time"
    : isDischargeDetailsFlow
    ? "Planned Discharge Time"
    : "Discharge Time";

/** Text of a legacy option label (`<div>Text</div>`, a string, or the lookup `name`). */
export const optionText = (option) => {
  if (option?.name != null && option.name !== "") return String(option.name);
  const label = option?.label;
  if (label == null) return String(option?.value ?? "");
  if (typeof label === "string" || typeof label === "number") return String(label);
  if (isValidElement(label)) {
    const children = label.props?.children;
    if (Array.isArray(children)) return children.join("");
    if (children != null) return String(children);
  }
  return String(option?.value ?? "");
};

/** Legacy select options -> DS Dropdown options: same values, legacy label text. */
export const toFieldOptions = (options = []) =>
  (Array.isArray(options) ? options : []).map((option) => ({
    value: option.value,
    label: optionText(option),
  }));
