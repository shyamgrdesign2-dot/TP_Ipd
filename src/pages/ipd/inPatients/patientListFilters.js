import moment from "moment";

const dateFormat = "YYYY-MM-DD";

const includesSearch = (value, search) =>
  String(value || "")
    .toLowerCase()
    .includes(search);

/**
 * Fields a free-text query is matched against. Kept in one place so every
 * patient list searches the same columns.
 */
export const matchesSearch = (patient, search) =>
  includesSearch(patient?.patientName, search) ||
  includesSearch(patient?.patientId, search) ||
  includesSearch(patient?.mrno, search) ||
  includesSearch(patient?.admissionNo, search) ||
  includesSearch(patient?.admissionId, search) ||
  includesSearch(patient?.contactNumber, search) ||
  includesSearch(patient?.ward, search) ||
  includesSearch(patient?.room, search) ||
  includesSearch(patient?.bedNumber, search) ||
  includesSearch(patient?.doctorName, search) ||
  includesSearch(patient?.referredDoctorName, search) ||
  includesSearch(patient?.orderNumber, search);

/**
 * Resolve the effective search term. The raw (undebounced) query decides
 * whether a search is active at all, so clearing the box empties the list
 * filter immediately instead of waiting out the debounce, while the debounced
 * value supplies the actual term.
 */
export const resolveSearchTerm = (rawQuery, debouncedQuery) =>
  rawQuery.trim() ? debouncedQuery.trim().toLowerCase() : "";

/**
 * Client-side equivalent of the search/doctor/ward/date filters that used to be
 * sent to the patients API. Every IPD patient list runs this over the records it
 * already holds, so typing filters instantly with no network round-trip.
 *
 * `basePredicate` carries the per-tab discharge-status rule (in-patients vs
 * discharged vs intimated), which is the one thing the tabs genuinely differ on.
 */
export const filterPatients = ({
  patients = [],
  search = "",
  selectedDoctors = [],
  selectedWards = [],
  wards = [],
  dateRange = null,
  applyWardFilter = true,
  basePredicate,
}) => {
  const selectedDoctorSet = new Set(selectedDoctors.map((id) => String(id)));
  const activeSelectedWards = applyWardFilter ? selectedWards : [];
  const selectedWardSet = new Set(activeSelectedWards.map((id) => String(id)));
  const selectedWardNames = new Set(
    wards
      .filter((ward) => selectedWardSet.has(String(ward?.id)))
      .map((ward) => String(ward?.name || "").toLowerCase())
      .filter(Boolean)
  );

  return patients.filter((patient) => {
    if (basePredicate && !basePredicate(patient)) return false;

    if (selectedDoctorSet.size > 0) {
      const doctorId = String(
        patient?.filterDoctorId || patient?.doctorId || ""
      );
      if (!selectedDoctorSet.has(doctorId)) return false;
    }

    if (selectedWardSet.size > 0) {
      const wardId = String(
        patient?.filterWardId ||
          patient?.wardId ||
          patient?.patientData?.ward?.id ||
          patient?.patientData?.ward?.wardId ||
          patient?.patientData?.ward_id ||
          ""
      );
      const wardName = String(
        patient?.ward || patient?.patientData?.ward?.title || ""
      ).toLowerCase();
      if (!selectedWardSet.has(wardId) && !selectedWardNames.has(wardName)) {
        return false;
      }
    }

    // The date control is labelled "Filter by Admitted Date" on every tab, so
    // it always matches against admittedOn.
    if (dateRange?.startDate && dateRange?.endDate) {
      const admittedDate = moment(patient?.admittedOn).startOf("day");
      const rangeStart = moment(dateRange.startDate, dateFormat).startOf("day");
      const rangeEnd = moment(dateRange.endDate, dateFormat).endOf("day");
      if (
        !admittedDate.isValid() ||
        admittedDate.isBefore(rangeStart) ||
        admittedDate.isAfter(rangeEnd)
      ) {
        return false;
      }
    }

    if (!search) return true;

    return matchesSearch(patient, search);
  });
};
