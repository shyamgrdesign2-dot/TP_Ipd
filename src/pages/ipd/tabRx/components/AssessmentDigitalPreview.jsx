import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { defaultIcons as assessmentsIcons } from "../../../../assets/images/assessmentIcons/index";
import { buildAssessmentDigitalModel } from "./AssessmentDigitalPreviewHelpers";
import { IpdUiSwitch, lazyV2 } from "../../v2/kit/IpdUiSwitch";
import "../../assessmentForm/styles.scss";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
// IPD UI v2 (docs/ipd-v2/SPEC.md): the Tesseract rebuild of this preview, used when the flag is on.
const AssessmentDigitalPreviewV2 = lazyV2(() =>
  import("../../v2/assessment/preview/AssessmentDigitalPreviewV2")
, { layout: "document", label: "Loading digitized assessment" });

const valueRow = (lines) => (
  <div className="ipdaf-vitals-readonly">
    {lines.map((line, index) => (
      <React.Fragment key={line.key}>
        {index > 0 ? <span className="separator">|</span> : null}
        <span className={line.image ? "assessment-digital-field" : undefined}>
          <span className="vital-label">{line.label}:</span>
          {line.text ? ` ${line.text}` : null}
          {line.image ? (
            <img
              className="assessment-digital-image"
              src={line.image}
              alt={line.label}
            />
          ) : null}
        </span>
      </React.Fragment>
    ))}
  </div>
);

const Section = ({ id, title, children }) => (
  <CollapsibleWrapper
    title={title}
    icon={assessmentsIcons[`${id}PcDark`] || assessmentsIcons[`${id}Pc`]}
    collapsible={false}
    width="100%"
    className="collapsible-wrapper-class collapsible-wrapper-class-readonly"
    defaultOpen
  >
    {children}
  </CollapsibleWrapper>
);

/** Digital admission assessment, in the same sections as the typed form. */
const AssessmentDigitalPreviewLegacy = ({ data, meta = null }) => {
  const { dateTime, sections } = buildAssessmentDigitalModel(data, meta);
  if (!dateTime.length && !sections.length) return null;

  return (
    <div className="ipd-generic-form-container ipd-assessments-readable-container assessment-digital-preview">
      {dateTime.length > 0 && (
        <div className="ipdaf-vitals-readonly" style={{ margin: "0 0 12px" }}>
          {valueRow(dateTime)}
        </div>
      )}
      {sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title}>
          {section.groups
            ? section.groups.map((group) => (
                <div
                  key={group.id}
                  className="ipdaf-vitals-main-container ipdaf-vitals-main-container-readonly"
                >
                  <div className="ipdaf-vitals-header">
                    <img
                      src={
                        assessmentsIcons[`${group.id}Pc`] ||
                        assessmentsIcons.functionalAssessmentPc ||
                        assessmentsIcons.vitalsPc
                      }
                      alt=""
                    />
                    <div>{group.title}</div>
                  </div>
                  {valueRow(group.lines)}
                </div>
              ))
            : valueRow(section.lines)}
        </Section>
      ))}
    </div>
  );
};

/** Legacy markup by default; the v2 rebuild when the IPD UI v2 flag is on. */
const AssessmentDigitalPreview = (props) => (
  <IpdUiSwitch
    legacy={<AssessmentDigitalPreviewLegacy {...props} />}
    v2={<AssessmentDigitalPreviewV2 {...props} />}
  />
);

export default AssessmentDigitalPreview;
