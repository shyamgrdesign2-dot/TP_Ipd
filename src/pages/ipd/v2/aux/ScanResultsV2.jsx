/**
 * ScanResultsV2: the Scan Results tab of the Lab Results page, v2.
 *
 * Behaviour: useScanResultsController (shared with the legacy ScanResults.jsx, moved verbatim):
 * the same getScanResults read (category, date range, 1500 days, mrno), error toast and the GenX
 * hospital gate (no category / date filters for GenX integrated hospitals).
 * Presentation: a filter row (category toggle buttons in the legacy order and wording, then the
 * date range filter), then a responsive grid of scan cards. Each card is the shared medical
 * record card (RecordCard, legacy bridge: thumbnail, preview drawer and download live inside it)
 * with EXACTLY the legacy props. Empty copy: "No Scan Results available".
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import useScanResultsController from "../../labResults/useScanResultsController";
import RecordCard from "../../../medicalRecords/components/recordCard/RecordCard";
import { IPD } from "../../../../utils/locale";
import { EmptyState, LoadingSkeleton } from "../kit";
import DateRangeFilterV2 from "./DateRangeFilterV2";
import { AUX_ICONS } from "./auxIcons";
import styles from "./LabResultsPageV2.module.css";

export default function ScanResultsV2() {
  const {
    scanResults,
    scanLoading,
    selectedDateRange,
    dateStatus,
    activeScanCategory,
    isGenxIntegratedHospital,
    categoryOptionHandler,
    onDateCancel,
    onDateRangeChange,
  } = useScanResultsController();

  return (
    <div className={styles.pane} data-pane="scan">
      {!isGenxIntegratedHospital && (
        <div className={styles.filterBar}>
          <div className={styles.categories} role="group" aria-label="Scan category">
            {IPD.SCAN_RESULTS_CATEGORIES.map((item) => {
              const active = item?.id === activeScanCategory;
              return (
                <Button
                  key={item?.id}
                  variant={active ? "tonal" : "ghost"}
                  theme={active ? "primary" : "neutral"}
                  size="sm"
                  aria-pressed={active}
                  onClick={() => categoryOptionHandler(item?.id)}
                >
                  {item?.name}
                </Button>
              );
            })}
          </div>
          <DateRangeFilterV2
            dateRange={selectedDateRange}
            dateStatus={dateStatus}
            onRangeChange={onDateRangeChange}
            onCancel={onDateCancel}
            placeholder="Filter by date"
          />
        </div>
      )}

      {scanLoading ? (
        <LoadingSkeleton layout="table" label="Loading scan results" lines={3} />
      ) : scanResults.length > 0 ? (
        <ul className={styles.scanGrid} aria-label="Scan results">
          {scanResults.map((cardData, index) => (
            <li key={index} className={styles.scanItem} data-bridge="RecordCard">
              <RecordCard
                cardData={cardData}
                medicalReportDrawer={() => {}}
                handleDrawerUploadDoc={() => {}}
                setFilesData={() => {}}
                setIsEditDocument={() => {}}
                setUploadDocDrawer={() => {}}
                isIpd
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={AUX_ICONS.scan} title="No Scan Results available" />
      )}
    </div>
  );
}
