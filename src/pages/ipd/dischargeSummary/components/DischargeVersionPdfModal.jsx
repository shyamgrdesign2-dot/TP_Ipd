import React, { Suspense, lazy } from "react";

// IPD v2 only (owner, 14-Dec-2026: the old IPD UI is removed). Behaviour lives in
// useDischargeVersionPdfController, used by the v2 viewer. Plain lazy + an empty fallback: the
// closed viewer must not flash a skeleton in the workspace.
const DischargeVersionPdfModalV2 = lazy(() => import("../../v2/discharge/preview/DischargeVersionPdfModalV2"));

const DischargeVersionPdfModal = (props) => (
  <Suspense fallback={null}>
    <DischargeVersionPdfModalV2 {...props} />
  </Suspense>
);

export default DischargeVersionPdfModal;
