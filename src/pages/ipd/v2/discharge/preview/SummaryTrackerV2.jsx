/**
 * SummaryTrackerV2: the "Summary Progress" panel beside the read-only discharge summary (v2 view
 * of dischargeSummary/components/CollapsibleSummaryTracker/DischargeSummaryTracker.jsx and
 * CollapsibleSummaryTracker.jsx).
 *
 * Behaviour is the legacy tracker's, through the shared controllers (moved verbatim):
 *   useDischargeSummaryTrackerController   store read, one open section, section mapping
 *   useCollapsibleSummaryTrackerController per section: open state, filled / total, toggle
 *
 * Cluster anatomy (SPEC 3): ONE card (PreviewCard, level 1). Sections are accordion rows inside
 * it separated by hairlines, not boxes. Each row: violet section chip, section heading 14/20 and
 * its status badge ("03/12 Information Added" or "Not Filled Yet", legacy text); the open row
 * lists its fields with the same per-field badges and the legacy hint chip.
 */
import React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  TPLibraryIcon,
} from "@dhspl-tatvacare/tesseract-ui";
import { PreviewCard } from "../../kit";
import {
  useCollapsibleSummaryTrackerController,
  useDischargeSummaryTrackerController,
} from "../../../dischargeSummary/components/CollapsibleSummaryTracker/useSummaryTrackerController";
import { DISCHARGE_ICONS, trackerSectionIcon } from "./dischargeIcons";
import styles from "./SummaryTrackerV2.module.css";

export const TRACKER_TITLE = "Summary Progress";
export const TRACKER_DESCRIPTION = "Track completion status of each section";

/** Legacy section chip copy: "03/12 Information Added", or "Not Filled Yet" when none. */
export const sectionStatusLabel = (stats) =>
  String(stats.filled).padStart(2, "0") !== "00"
    ? `${String(stats.filled).padStart(2, "0")}/${String(stats.total).padStart(2, "0")} Information Added`
    : "Not Filled Yet";

const FieldStatus = ({ filled }) =>
  filled ? (
    <Badge variant="soft" color="success" size="sm">
      Information Added
    </Badge>
  ) : (
    <Badge variant="soft" color="neutral" size="sm">
      Not Filled Yet
    </Badge>
  );

function TrackerSection({ section, openId, setOpenId }) {
  const { stats, handleToggle } = useCollapsibleSummaryTrackerController({
    section,
    openId,
    setOpenId,
  });
  const sectionFilled = String(stats.filled).padStart(2, "0") !== "00";
  return (
    <AccordionItem value={section.id} className={styles.item} data-section={section.id}>
      <AccordionTrigger
        headingLevel={4}
        className={styles.trigger}
        onClick={(event) => {
          // The legacy toggle decides (one section open at a time); the DS toggle stands down.
          event.preventDefault();
          handleToggle();
        }}
      >
        <span className={styles.triggerInner}>
          <span className={styles.chip} aria-hidden="true">
            <TPLibraryIcon name={trackerSectionIcon(section)} variant="bulk" size={18} />
          </span>
          <span className={styles.triggerText}>
            <span className={styles.sectionTitle}>{section.heading || section.title}</span>
            <Badge variant="soft" color={sectionFilled ? "success" : "neutral"} size="sm">
              {sectionStatusLabel(stats)}
            </Badge>
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className={styles.content}>
        <ul className={styles.fields}>
          {section.children?.map((item) => (
            <li key={item.id} className={styles.field}>
              <span className={styles.fieldText}>
                <span className={styles.fieldTitle}>{item.title}</span>
                {item.hint ? (
                  <Badge variant="outline" color="neutral" size="sm">
                    {item.hint}
                  </Badge>
                ) : null}
              </span>
              <FieldStatus filled={item.isDataFilled} />
            </li>
          ))}
        </ul>
      </AccordionContent>
    </AccordionItem>
  );
}

export default function SummaryTrackerV2() {
  const { openId, setOpenId, sectionsWithData } = useDischargeSummaryTrackerController();
  return (
    <PreviewCard
      className={styles.card}
      icon={DISCHARGE_ICONS.tracker}
      title={TRACKER_TITLE}
      meta={<p className={styles.description}>{TRACKER_DESCRIPTION}</p>}
      flush
      data-discharge="summary-tracker"
    >
      <Accordion
        type="single"
        collapsible
        density="compact"
        value={openId ?? ""}
        className={styles.accordion}
      >
        {sectionsWithData.map((section) => (
          <TrackerSection key={section.id} section={section} openId={openId} setOpenId={setOpenId} />
        ))}
      </Accordion>
    </PreviewCard>
  );
}
