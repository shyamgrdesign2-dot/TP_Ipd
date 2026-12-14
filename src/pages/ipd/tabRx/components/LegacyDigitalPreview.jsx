import React from "react";
import DigitizedContent from "./DigitizedContent";
import AssessmentDigitalPreview from "./AssessmentDigitalPreview";
import useLegacyDigitalPreviewController from "./useLegacyDigitalPreviewController";

class PreviewBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("[LegacyDigitalPreview] readable preview failed", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Digital tab. Admission Assessment keeps its typed sections. Every other form
// uses the same row layout as a typed card: generic icon, title, then values.
const LegacyDigitalPreview = ({ entry }) => {
  const { values, meta } = useLegacyDigitalPreviewController({ entry });

  const fallback = <DigitizedContent data={values} meta={meta} />;

  if (entry.formKey === "assessment") {
    return (
      <PreviewBoundary key={entry.id} fallback={fallback}>
        <AssessmentDigitalPreview data={values} meta={meta} />
      </PreviewBoundary>
    );
  }

  return fallback;
};

export default LegacyDigitalPreview;
