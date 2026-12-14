/**
 * IpdUiSwitch: renders `legacy` or `v2` from the IPD UI flag (useIpdUiV2).
 *
 *   <IpdUiSwitch legacy={<AssessmentsForm />} v2={<AssessmentEditorV2 />} />
 *
 * Props
 *   legacy   node  the production element (rendered when the flag is off; default)
 *   v2       node  the v2 element (rendered when the flag is on)
 *   fallback node  Suspense fallback for a lazy v2 element (default: LoadingSkeleton)
 *
 * lazyV2(loader, { layout, sections, label }): React.lazy with a Suspense boundary built in, so a v2
 * component can be dropped into a route element or a switch without its own <Suspense>.
 *
 *   const AssessmentEditorV2 = lazyV2(() => import("./pages/ipd/v2/assessment/editor/AssessmentEditorV2"));
 *   <IpdUiSwitch legacy={<AssessmentsForm />} v2={<AssessmentEditorV2 />} />
 */
import React, { Suspense, lazy } from "react";
import useIpdUiV2 from "./useIpdUiV2";
import { LoadingSkeleton } from "./Feedback";

export function IpdUiSwitch({ legacy = null, v2 = null, fallback }) {
  const isV2 = useIpdUiV2();
  if (!isV2) return legacy;
  return <Suspense fallback={fallback ?? <LoadingSkeleton />}>{v2}</Suspense>;
}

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

export default IpdUiSwitch;
