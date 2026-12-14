/**
 * crossReferralFormHelpers: pure data helpers of the Cross Referral request and consultant
 * response forms, shared by the legacy views (ReferralInformation.jsx,
 * CrossReferralConsultantNotes.jsx) and the v2 views (v2/crossref/editor/**).
 * Moved VERBATIM from (git HEAD 69d3d75dc):
 *   - ReferralInformation.jsx lines 98-132   relatives list + option keys / values
 *   - ReferralInformation.jsx lines 187-212  doctor options (referringTo by department, else doctors list)
 *   - ReferralInformation.jsx lines 317-321  department options
 *   - ReferralInformation.jsx line 371       informed time format
 *   - ReferralInformation.jsx lines 463-477  referral date display format + normalizeDate
 *   - CrossReferralConsultantNotes.jsx lines 366-387  follow-up display format + normalizeDate
 * Option builders return the legacy { key, value } pair plus the label TEXT and the label key;
 * each view wraps the text in its own label markup (legacy: <div key={labelKey}>{labelText}</div>).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

export const RELATIVE_OPTIONS = [
  {
    id: 1,
    role: "Father",
  },
  {
    id: 2,
    role: "Mother",
  },
  {
    id: 3,
    role: "Son",
  },
  {
    id: 4,
    role: "Daughter",
  },
  {
    id: 5,
    role: "Husband",
  },
  {
    id: 6,
    role: "Wife",
  },
  {
    id: 7,
    role: "Relative",
  },
];

export const getRelativeOptions = () =>
  RELATIVE_OPTIONS.map((relative) => ({
    key: JSON.stringify(relative),
    value: relative.role,
    labelKey: relative.id,
    labelText: relative.role,
  }));

export const getDoctorOptions = ({
  role,
  selectedDepartment,
  admittingDoctorId,
  doctorsList,
}) => {
  let options = [];

  if (role.id === "referringTo" && selectedDepartment?.doctors) {
    options = selectedDepartment?.doctors
      ?.filter(
        (doctor) =>
          !admittingDoctorId ||
          String(doctor.doctorId) !== String(admittingDoctorId)
      )
      ?.map((doctor) => ({
        key: JSON.stringify({
          id: doctor.doctorId,
          name: doctor.doctorName,
          role: doctor.role,
          speciality: doctor.speciality,
        }),
        value: doctor.doctorName,
        labelKey: doctor.doctorId,
        labelText: doctor.doctorName,
      }));
  } else {
    options = (doctorsList || []).map((item) => ({
      key: JSON.stringify(item),
      value: item.name,
      labelKey: item.id,
      labelText: item.name,
    }));
  }
  return options;
};

export const getDepartmentOptions = (departmentRolesData) =>
  (departmentRolesData || []).map((item) => ({
    key: JSON.stringify(item),
    value: item.department,
    labelKey: item.departmentId,
    labelText: item.department,
  }));

export const INFORMED_TIME_FORMAT = "h:mm A";

export const REFERRAL_DATE_DISPLAY_FORMAT = "D MMM YYYY";

export const normalizeReferralDate = (value) => {
  const dateDisplayFormat = REFERRAL_DATE_DISPLAY_FORMAT;
  if (!value) return "";
  const formats = [
    "D MMM YYYY",
    "Do MMM YYYY",
    "Do MMMM YYYY",
    "D MMMM YYYY",
    "YYYY-MM-DD",
  ];
  const parsed = dayjs(value, formats, true);
  if (parsed.isValid()) return parsed.format(dateDisplayFormat);
  const fallback = dayjs(value);
  return fallback.isValid() ? fallback.format(dateDisplayFormat) : "";
};

export const FOLLOW_UP_DISPLAY_FORMAT = "D MMM YYYY";

export const normalizeFollowUpDate = (value) => {
  const dateDisplayFormat = FOLLOW_UP_DISPLAY_FORMAT;
  if (!value) return "";
  const formats = [
    "D MMM YYYY",
    "Do MMM YYYY",
    "Do MMMM YYYY",
    "D MMMM YYYY",
    "D-M-YYYY",
    "DD-MM-YYYY",
    "D/M/YYYY",
    "DD/MM/YYYY",
    "YYYY-MM-DD",
  ];
  const parsed = dayjs(value, formats, true);
  if (parsed.isValid()) return parsed.format(dateDisplayFormat);
  const fallback = dayjs(value);
  return fallback.isValid() ? fallback.format(dateDisplayFormat) : "";
};

/** Legacy empty rich text value (ReferralInformation.jsx 437-442, CrossReferralConsultantNotes.jsx 271-276). */
export const EMPTY_RICH_TEXT = () => [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];
