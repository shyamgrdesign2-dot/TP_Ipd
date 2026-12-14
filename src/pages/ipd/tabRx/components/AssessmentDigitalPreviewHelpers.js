/**
 * AssessmentDigitalPreviewHelpers: the data step of the digital (digitized) Admission Assessment
 * preview, shared by the legacy view (tabRx/components/AssessmentDigitalPreview.jsx) and the v2
 * view (v2/assessment/preview/AssessmentDigitalPreviewV2.jsx).
 * Moved VERBATIM from AssessmentDigitalPreview.jsx lines 46-48 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { toTypedBody } from "../services/prescoToProgressNote";
import { assessmentDigitalSections } from "../../../../utils/assessmentDigitalSections";

/** { dateTime, sections } for a digitized assessment bag and its display meta. */
export const buildAssessmentDigitalModel = (data, meta = null) => {
  const typed = toTypedBody("assessment", data && typeof data === "object" ? data : {}, {});
  const body = meta ? { ...typed, displayMeta: meta } : typed;
  const { dateTime, sections } = assessmentDigitalSections(body);
  return { dateTime, sections };
};

export default buildAssessmentDigitalModel;
