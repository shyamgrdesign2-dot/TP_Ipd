import React from "react";
import { lazyV2 } from "../v2/kit/lazyV2";

// IPD v2 only (owner, 14-Dec-2026: the old IPD UI is removed). Behaviour (PDF build, print,
// download, settings, back) lives in usePreviewAdmissionAssessmentController, used by the v2 page.
const PreviewAdmissionAssessmentV2 = lazyV2(() => import("../v2/assessment/preview/print/PreviewAdmissionAssessmentV2"), {
  layout: "document",
  label: "Loading admission assessment preview",
});

const PreviewAdmissionAssessment = () => <PreviewAdmissionAssessmentV2 />;

export default React.memo(PreviewAdmissionAssessment);
