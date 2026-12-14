/**
 * DigitalPreviewV2: the Digital tab of a digitized written entry (v2). Same data step as legacy
 * (useLegacyDigitalPreviewController: reviewed values + template display meta) and the same
 * split: Admission Assessment keeps its typed sections (the assessment-preview area's v2
 * AssessmentDigitalPreviewV2), behind an error boundary that falls back to the generic
 * DigitizedContentV2, exactly like legacy LegacyDigitalPreview.
 */
import React from "react";
import useLegacyDigitalPreviewController from "../../tabRx/components/useLegacyDigitalPreviewController";
import AssessmentDigitalPreviewV2 from "../assessment/preview/AssessmentDigitalPreviewV2";
import DigitizedContentV2 from "./DigitizedContentV2";

class PreviewBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("[DigitalPreviewV2] readable preview failed", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function DigitalPreviewV2({ entry }) {
  const { values, meta } = useLegacyDigitalPreviewController({ entry });
  const fallback = <DigitizedContentV2 data={values} meta={meta} />;
  if (entry.formKey === "assessment") {
    return (
      <PreviewBoundary key={entry.id} fallback={fallback}>
        <AssessmentDigitalPreviewV2 data={values} meta={meta} />
      </PreviewBoundary>
    );
  }
  return fallback;
}
