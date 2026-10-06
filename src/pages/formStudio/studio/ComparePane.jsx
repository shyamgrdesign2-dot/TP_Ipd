import React, { useState } from "react";
import { SegmentedControl, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";

// The original paper next to the digital sheet: the blank template (stored
// thumbnail, or this session's upload) and the filled pages from the last
// digitize in this session.
const Page = ({ item, index }) => {
  if (item.type === "application/pdf") {
    return item.url ? (
      <iframe className="fs-compare__pdf" title={`${item.name || "PDF"} page ${index + 1}`} src={item.url} />
    ) : (
      <div className="fs-compare__empty">
        <TPLibraryIcon name="document-text" variant="linear" size={24} />
        <span>PDF previews are kept for this session only.</span>
      </div>
    );
  }
  return <img className="fs-compare__img" src={item.url} alt={`${item.name || "Page"} ${index + 1}`} />;
};

const ComparePane = ({ templatePages = [], filledPages = [], initial = "template" }) => {
  const [source, setSource] = useState(filledPages.length && initial === "filled" ? "filled" : "template");
  const both = templatePages.length && filledPages.length;
  const active = source === "filled" && filledPages.length ? filledPages : templatePages.length ? templatePages : filledPages;
  return (
    <div className="fs-compare" aria-label="Original pages">
      <div className="fs-compare__bar">
        {both ? (
          <SegmentedControl
            size="sm"
            theme="neutral"
            aria-label="Which pages"
            value={source}
            onValueChange={setSource}
            options={[
              { value: "template", label: "Template" },
              { value: "filled", label: "Filled pages" },
            ]}
          />
        ) : (
          <span className="fs-compare__label">{templatePages.length ? "Template" : "Filled pages"}</span>
        )}
      </div>
      <div className="fs-compare__pages">
        {active.length ? (
          active.map((item, i) => <Page key={`${item.url || item.name}-${i}`} item={item} index={i} />)
        ) : (
          <div className="fs-compare__empty">
            <TPLibraryIcon name="gallery" variant="linear" size={24} />
            <span>No original for this form. Forms made from an uploaded template show it here.</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComparePane;
