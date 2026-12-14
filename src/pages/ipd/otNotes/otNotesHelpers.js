/**
 * otNotesHelpers: pure helpers of the OT Notes editor, shared by the legacy views
 * (OtNotes.jsx, SurgeryDetails.jsx, SurgeryTeam.jsx, PostOperativeNotes.jsx) and the v2 view
 * (v2/ot/editor/**).
 * Moved VERBATIM from (git HEAD 69d3d75dc):
 *   otNoteHasTypedData          OtNotes.jsx lines 63-76
 *   getOtAutoFillTitle          OtNotes.jsx lines 755-761 (the LayoutWithMenu autoFillTitle)
 *   buildProcedureSelectOptions SurgeryDetails.jsx lines 80-118
 *   buildGenxLookupOptions      SurgeryDetails.jsx lines 222-230
 *   ANAESTHESIA_TYPES           SurgeryDetails.jsx lines 288-294 (values; the legacy view wraps
 *                               each label in a <div>)
 *   buildGenxSurgeonOptions     SurgeryTeam.jsx lines 41-45
 *   buildTeamRoleOptions        SurgeryTeam.jsx lines 109-138
 *   buildWardOptions            PostOperativeNotes.jsx lines 51-55
 * Option labels are rendered by the caller (`renderLabel`, `renderCustomLabel`): the legacy view
 * passes the same JSX it always rendered, v2 passes plain strings. Keys, values, filtering,
 * sorting and de-duplication are unchanged.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { isWrittenOtNote } from "../tabRx/services/writtenEntriesApi";

export const otNoteHasTypedData = (row) => {
  if (!row || isWrittenOtNote(row)) return false;
  const bag = row.otNotes || {};
  const procedure = bag.surgeryDetails?.procedureName;
  const hasProcedure = Array.isArray(procedure)
    ? procedure.length > 0
    : !!String(procedure || "").trim();
  return (
    hasProcedure ||
    !!bag.operativeNotes ||
    !!bag.intraOperativeNotes ||
    !!bag.postOperativeNotes
  );
};

export const getOtAutoFillTitle = (autofillOtSource) =>
  autofillOtSource
    ? `Autofill From Prev. OT Notes (${new Date(
        autofillOtSource.createdAt
      ).toLocaleDateString()}, ${new Date(
        autofillOtSource.createdAt
      ).toLocaleTimeString()})`
    : "";

export const buildProcedureSelectOptions = ({
  surgeryProcedureOptions,
  searchQuery,
  isZydusSingleProcedureSelect,
  renderLabel,
  renderCustomLabel,
}) => {
  const options = (surgeryProcedureOptions || []).map((item) => ({
    key: JSON.stringify(item),
    value: item.name,
    label: renderLabel(item),
  }));

  if (searchQuery && !isZydusSingleProcedureSelect) {
    const trimmedQuery = searchQuery.trim();

    if (trimmedQuery) {
      const isItemExists = surgeryProcedureOptions.some(
        (item) => item.name.toLowerCase() === trimmedQuery.toLowerCase()
      );

      if (!isItemExists) {
        options.push({
          key: JSON.stringify({
            change: 1,
            name: trimmedQuery,
            isCustom: true,
          }),
          value: trimmedQuery,
          label: trimmedQuery, // Use just the search term for display
          customLabel: renderCustomLabel(trimmedQuery),
        });
      }
    }
  }
  return options;
};

export const buildGenxLookupOptions = (options, renderLabel) =>
  (options || [])
    .filter((item) => item?.isActive !== false)
    .slice()
    .sort((a, b) => (a?.displayOrder ?? 0) - (b?.displayOrder ?? 0))
    .map((item) => ({
      value: String(item.lookUpId),
      label: renderLabel(item),
      entry: item,
    }));

export const ANAESTHESIA_TYPES = [
  "General",
  "Spinal",
  "Epidural",
  "Local",
  "Sedation",
];

export const buildGenxSurgeonOptions = (genxSurgeonOptions, renderLabel) =>
  (genxSurgeonOptions || []).map((item) => ({
    value: String(item.employeeId),
    label: renderLabel(item),
    entry: item,
  }));

export const buildTeamRoleOptions = (doctorsList, role, renderLabel) => {
  const removeDoctors =
    role.id === "floorCirculatingNurse" || role.id === "scrubNurse";
  const options = (doctorsList || [])
    .filter((item) =>
      removeDoctors
        ? item.role && !/Doctor|Dr\./i.test(item.role)
        : item.role && !!/Doctor|Dr\./i.test(item.role)
    )
    .map((item) => ({
      key: JSON.stringify(item),
      value: item.name,
      label: renderLabel(item),
    }));
  const seenIds = new Set();
  const uniqueOptions = [];
  for (const opt of options) {
    let item;
    try {
      item = opt.key ? JSON.parse(opt.key) : null;
    } catch (e) {
      item = null;
    }
    if (item && item.id !== undefined && !seenIds.has(item.id)) {
      seenIds.add(item.id);
      uniqueOptions.push(opt);
    } else if (!item || item.id === undefined) {
      uniqueOptions.push(opt);
    }
  }
  return uniqueOptions;
};

export const buildWardOptions = (wards, renderLabel) =>
  (wards || []).map((item) => ({
    key: JSON.stringify(item),
    value: item.name,
    label: renderLabel(item),
  }));
