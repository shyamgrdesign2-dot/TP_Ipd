/**
 * LabResultsV2: the Lab Results workspace tab (GenX lab reports), v2.
 * Rendered by patientDetails.jsx renderContentV2 case "labResults". No props (legacy passes none;
 * the controller reads the uhid from router state, as GenxLabResults does).
 *
 * Behaviour: useGenxLabResultsController (shared with the legacy GenxLabResults.jsx, moved
 * verbatim). Presentation (SPEC.md 3): ONE record cluster "Lab reports" (PreviewCard, flush body)
 * holding a divided list instead of a grid of boxed tiles; each row is a file chip, the report
 * name (opens the preview) and blue tonal Open / Download icon actions. Load more sits under the
 * list. States keep the legacy copy: no uhid or no rows "No Lab Results available", a failed read
 * "Could not load lab results. Please try again." (legacy had no retry; none added).
 */
import React from "react";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import useGenxLabResultsController from "../../labResults/useGenxLabResultsController";
import { ActionIcon, EmptyState, EMPTY_VALUE, LoadingSkeleton, PreviewCard, ScopeRoot, cleanCopy } from "../kit";
import LabReportPreviewDrawerV2 from "./LabReportPreviewDrawerV2";
import { AUX_ICONS } from "./auxIcons";
import styles from "./LabResultsV2.module.css";

const reportTitle = (result) => cleanCopy(result?.serviceName) || EMPTY_VALUE;

function LabReportRow({ result, onOpen, onDownload }) {
  const title = reportTitle(result);
  return (
    <li className={styles.row} data-row="lab-report">
      <span className={styles.fileChip} aria-hidden="true">
        <TPLibraryIcon name={AUX_ICONS.report} variant="bulk" size={18} />
      </span>
      <button type="button" className={styles.name} onClick={onOpen}>
        {title}
      </button>
      <span className={styles.actions}>
        <ActionIcon icon={AUX_ICONS.open} label="Open report" aria-label={`Open report: ${title}`} onClick={onOpen} />
        <ActionIcon icon={AUX_ICONS.download} label="Download" aria-label={`Download report: ${title}`} onClick={onDownload} />
      </span>
    </li>
  );
}

export default function LabResultsV2() {
  const { uhid, results, page, isLoading, hasError, preview, setPreview, loadPage, openPreview, downloadReport, hasMore } =
    useGenxLabResultsController();

  let body;
  if (!uhid) {
    body = <EmptyState icon={AUX_ICONS.lab} title="No Lab Results available" />;
  } else if (hasError) {
    body = <EmptyState icon={AUX_ICONS.error} title="Could not load lab results. Please try again." />;
  } else if (results.length === 0 && !isLoading) {
    body = <EmptyState icon={AUX_ICONS.lab} title="No Lab Results available" />;
  } else if (results.length === 0) {
    body = <LoadingSkeleton layout="table" label="Loading lab reports" lines={3} />;
  } else {
    body = (
      <PreviewCard icon={AUX_ICONS.lab} title="Lab reports" flush data-card="lab-reports">
        <ul className={styles.list} aria-label="Lab reports">
          {results.map((result) => (
            <LabReportRow
              key={result.labResultId}
              result={result}
              onOpen={() => openPreview(result)}
              onDownload={() => downloadReport(result)}
            />
          ))}
        </ul>
        {hasMore ? (
          <div className={styles.more}>
            {/* Violet tonal with a down chevron (owner, 09-Dec-2026): reads as "show more below". */}
            <Button
              variant="tonal"
              theme="primary"
              size="sm"
              className={styles.loadMore}
              loading={isLoading}
              onClick={() => loadPage(page + 1)}
              rightIcon={<TPLibraryIcon name="arrow-down4" variant="linear" size={16} />}
            >
              Load more
            </Button>
          </div>
        ) : null}
      </PreviewCard>
    );
  }

  return (
    <ScopeRoot surface="lab-results-preview" className={styles.root}>
      <div className={styles.scroll}>{body}</div>
      <LabReportPreviewDrawerV2 preview={preview} onClose={() => setPreview(null)} />
    </ScopeRoot>
  );
}
