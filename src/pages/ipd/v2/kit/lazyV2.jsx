/**
 * lazyV2(loader, { layout, sections, label, page }): React.lazy with its Suspense boundary built
 * in, so a v2 screen drops into a route element or a tab without its own <Suspense>. The fallback
 * is the page-specific LoadingSkeleton.
 *
 *   const AssessmentEditorV2 = lazyV2(() => import("./pages/ipd/v2/assessment/editor/AssessmentEditorV2"));
 *
 * The IPD workspace is v2 only (owner, 14-Dec-2026): the old legacy/v2 switch and its flag are gone.
 */
import React, { Suspense, lazy } from "react";
import { LoadingSkeleton } from "./Feedback";

export function lazyV2(loader, { sections, layout, label, page } = {}) {
  const Lazy = lazy(loader);
  function LazyV2(props) {
    return (
      <Suspense fallback={<LoadingSkeleton sections={sections} layout={layout} label={label} page={page} />}>
        <Lazy {...props} />
      </Suspense>
    );
  }
  LazyV2.displayName = "LazyV2";
  return LazyV2;
}

export default lazyV2;
