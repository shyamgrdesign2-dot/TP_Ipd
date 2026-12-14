/**
 * AssessmentDigitalPreviewV2: the digitized (Digital tab) Admission Assessment, v2
 * (owner: assessment-preview). Rendered by tabRx/components/AssessmentDigitalPreview.jsx through
 * IpdUiSwitch when the IPD UI v2 flag is on; same props ({ data, meta }).
 *
 * Data: buildAssessmentDigitalModel (tabRx/components/AssessmentDigitalPreviewHelpers.js), the
 * legacy data step moved verbatim, so the same sections, groups, labels, units and images show.
 * Presentation: legacy printed each section as one "Label: value | Label: value" run-on line.
 * v2 leaves the record time to the card's Filled by strip (Created at; FactTags when standalone), each section as an unboxed PreviewSection
 * (chip + 14/20 title, solid hairlines between sections), groups as SubGroups (dashed), and
 * every line as a labelled fact in a container-sized ValueGrid (long text takes the full row).
 * It sits inside the Written | Digital card, so it adds no card of its own.
 */
import React, { useContext } from "react";
import {
  FactTags,
  RxRows,
  rowsFromItems,
  RecordFactsContext,
  PreviewSection,
  ScopeRoot,
  SectionStack,
  SubGroup,
  ValueGrid,
  ValueItem,
  cleanCopy,
  isRecordedAllergy,
  orderClinicalLines,
  sectionIcon,
} from "../../kit";
import { buildAssessmentDigitalModel } from "../../../tabRx/components/AssessmentDigitalPreviewHelpers";
import { toTypedBody } from "../../../tabRx/services/prescoToProgressNote";
import { isLongDigitalText } from "./assessmentPreviewModel";
import styles from "./AssessmentPreview.module.css";

const sameText = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// A group whose only line repeats the group's own name ("Others" > "Others: ...") shows the text
// once, under the group tag (owner, 07-Dec-2026).
// Raw saved rows for a line (the shared model flattens lists to text): same typed body the model
// reads, looked up by the line key in the section, its nested blocks, then the top level.
function rawFinder(data) {
  const typed = toTypedBody("assessment", data && typeof data === "object" ? data : {}, {});
  const find = (obj, key, depth = 0) => {
    if (!obj || typeof obj !== "object" || depth > 3) return undefined;
    if (Array.isArray(obj[key])) return obj[key];
    for (const v of Object.values(obj)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        const hit = find(v, key, depth + 1);
        if (hit) return hit;
      }
    }
    return undefined;
  };
  return (key) => find(typed, key);
}

const DigitalLines = ({ lines = [], groupTitle, rawFor }) => (
  <ValueGrid columns={4}>
    {orderClinicalLines(lines).map((line) => (
      <ValueItem
        key={line.key}
        label={lines.length === 1 && sameText(line.label, groupTitle) ? null : line.label}
        tone={isRecordedAllergy(line.label, line.text) ? "alert" : undefined}
        full={!!line.image || isLongDigitalText(line.text) || !!(rawFor && rowsFromItems(rawFor(line.key)))}
        value={
          rawFor && rowsFromItems(rawFor(line.key)) ? (
            <RxRows rows={rowsFromItems(rawFor(line.key))} label={line.label} />
          ) : line.image ? (
            <span className={styles.digitalValue}>
              {line.text ? <span>{cleanCopy(line.text)}</span> : null}
              <img className={styles.digitalImage} src={line.image} alt={line.label} />
            </span>
          ) : line.text ? (
            <span className={styles.digitalValue}>{cleanCopy(line.text)}</span>
          ) : null
        }
      />
    ))}
  </ValueGrid>
);

export default function AssessmentDigitalPreviewV2({ data, meta = null }) {
  const { dateTime, sections } = buildAssessmentDigitalModel(data, meta);
  const rawFor = rawFinder(data);
  // Inside a card whose Filled by strip shows Created at, the record date / time are not repeated.
  const inStrip = useContext(RecordFactsContext) === "strip";
  const facts = dateTime.map((line, index) => ({
    id: `${line.label}-${index}`,
    label: String(line.label || "").replace(/:\s*$/, ""),
    value: line.text,
    icon: /time/i.test(line.label) ? "clock" : "calendar",
  }));
  if (!dateTime.length && !sections.length) return null;

  return (
    <ScopeRoot surface="assessment-digital">
      <div className={styles.digital} data-part="digital-assessment">
        {!inStrip && facts.length > 0 ? <FactTags items={facts} /> : null}
        <SectionStack divider="cards">
          {sections.map((section) => (
            <PreviewSection
              key={section.id}
              title={section.title}
              icon={sectionIcon(section.title, section.id)}
              data-section={section.id}
            >
              {section.groups ? (
                <SectionStack divider="dashed">
                  {section.groups.map((group) => (
                    <SubGroup key={group.id} label={group.title}>
                      <DigitalLines lines={group.lines} groupTitle={group.title} rawFor={rawFor} />
                    </SubGroup>
                  ))}
                </SectionStack>
              ) : (
                <DigitalLines lines={section.lines} groupTitle={section.title} rawFor={rawFor} />
              )}
            </PreviewSection>
          ))}
        </SectionStack>
      </div>
    </ScopeRoot>
  );
}
