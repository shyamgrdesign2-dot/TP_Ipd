/**
 * noteDisplayRules: small display rules the legacy consultant note preview takes from
 * components the consultant-preview area does not own. Each is PORTED VERBATIM from the line
 * range named on it (git HEAD 69d3d75dc) and covered by __tests__/legacyParity.test.jsx.
 * Do not edit behaviour here; promote to helpers next to the legacy files when their owners can
 * export them (reported to the integrator).
 */
import { isEmptyRichText } from "../../../../../components/PDFGenerator/utils/pdfUtils";
import { isZydus } from "../../../../../utils/utils";

/**
 * Read-only General Examination rows. Ported from
 * src/pages/ipd/assessmentForm/CNExaminationSection.jsx lines 141-163 (renderReadOnlyExamination):
 * enabled items only; an item is skipped when it has no chosen title, no value (or 0) and no
 * notes. Returns [{ id, label, value, notes }] where `value` is the chosen option title.
 */
export const readOnlyExaminationRows = (sectionData, examinationData) =>
  (sectionData?.children || [])
    .filter((item) => item.enabled)
    .map((item) => {
      const data = examinationData[item.id];
      if (
        !data?.title &&
        ((data?.value === undefined || data?.value == null || data?.value === 0) &&
          isEmptyRichText(data?.notes))
      )
        return null;
      return {
        id: item.id,
        label: item.title,
        value: data.title,
        notes: !isEmptyRichText(data?.notes) ? data.notes : null,
      };
    })
    .filter(Boolean);

/**
 * "Created By" / "Last Filled By" rules. Ported from
 * src/pages/ipd/otNotes/components/FilledByCards.jsx lines 13-28 and the update row (32-44).
 * ConsultantNotesPreview passes only the LAST update (lines 283-288), as here.
 */
export const filledByModel = ({ updates, createdByName, createdByRole, createdAt }) => {
  const isCreatedByNursing =
    isZydus() && String(createdByRole || "").trim().toLowerCase() === "nursing";
  const createdByDisplayName = isCreatedByNursing
    ? "Nurse"
    : createdByName || "-";
  const shouldShowCreatedByRole = createdByRole && !isCreatedByNursing;

  if (
    (!Array.isArray(updates) || updates.length === 0) &&
    !createdByName &&
    !createdByRole &&
    !createdAt
  ) {
    return null;
  }

  return {
    updates: (updates || []).map((update) => ({
      name: update?.updatedByName || update?.updatedBy || "-",
      at: update?.updatedBy ? update.updatedAt : null,
      role: shouldShowCreatedByRole ? createdByRole || "-" : null,
    })),
    created: {
      name: createdByDisplayName,
      at: createdAt,
      role: shouldShowCreatedByRole ? createdByRole || "-" : null,
    },
  };
};
