import React from "react";
import { lazyV2 } from "../../v2/kit/lazyV2";

// IPD v2 only (owner, 14-Dec-2026: the old IPD UI is removed). Same props ({ data, meta }).
const AssessmentDigitalPreviewV2 = lazyV2(() => import("../../v2/assessment/preview/AssessmentDigitalPreviewV2"), {
  layout: "document",
  label: "Loading digitized assessment",
});

const AssessmentDigitalPreview = (props) => <AssessmentDigitalPreviewV2 {...props} />;

export default AssessmentDigitalPreview;
