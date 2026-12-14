import React from "react";
import { lazyV2 } from "../v2/kit/lazyV2";

// IPD v2 only (owner, 14-Dec-2026: the old IPD UI is removed). The route keeps this file as its
// entry; behaviour (fetch, PDF build, print, download, navigation) lives in
// usePreviewDischargeSummaryController, used by the v2 page.
const PreviewDischargeSummaryV2 = lazyV2(() => import("../v2/discharge/preview/PreviewDischargeSummaryV2"), {
  layout: "document",
  label: "Loading discharge summary preview",
});

const PreviewDischargeSummary = () => <PreviewDischargeSummaryV2 />;

export default React.memo(PreviewDischargeSummary);
