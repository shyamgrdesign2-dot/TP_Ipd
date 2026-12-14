/**
 * PathologyResultsV2: the Pathology Results tab of the Lab Results page, v2.
 *
 * Behaviour: usePathologyResultsController (shared with the legacy PathologyResults.jsx, moved
 * verbatim): the same reads, selection rules, search debounce, date range handling, error toasts
 * and Add to Discharge Summary (with its toast). Presentation:
 *   - filter row: search ("Search by test name or category") + date range ("Filter by date");
 *   - ONE table frame (ClinicalTableFrame children mode): the Name column is sticky on the left,
 *     the date columns scroll horizontally INSIDE the frame under a sticky header (replaces the
 *     legacy header/row scroll-sync, same reading);
 *   - each category is a row group: select checkbox, name and an expand toggle (legacy: click the
 *     category header to expand, checkbox beside it); tests show when expanded;
 *   - each test: select checkbox, name, reference range tooltip (legacy popover copy), and per
 *     date the value with an up / down flag in error tone when outside the range;
 *   - the floating ToolbarActions block (selection count, Add to Discharge Summary) renders
 *     verbatim when tests are selected (legacy condition and props, hard rule 3).
 */
import React from "react";
import { Checkbox, InputBox, TPLibraryIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import usePathologyResultsController from "../../labResults/usePathologyResultsController";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";
import { ClinicalTableFrame, EMPTY_VALUE, EmptyState, LoadingSkeleton } from "../kit";
import DateRangeFilterV2 from "./DateRangeFilterV2";
import { AUX_ICONS } from "./auxIcons";
import styles from "./LabResultsPageV2.module.css";

/** The pathology slice stores the range as ["YYYY-MM-DD", "YYYY-MM-DD"]; the filter reads an object. */
export const toFilterRange = (range) => {
  if (!range) return null;
  if (Array.isArray(range)) return range[0] && range[1] ? { startDate: range[0], endDate: range[1] } : null;
  return range;
};

/** "min - max"; "-" when the server sent no range (legacy printed a bare " - "). Display only. */
export const rangeText = (refRange) => {
  const blank = (v) => v == null || v === "";
  if (!refRange || (blank(refRange.min) && blank(refRange.max))) return EMPTY_VALUE;
  return `${blank(refRange.min) ? EMPTY_VALUE : refRange.min} - ${blank(refRange.max) ? EMPTY_VALUE : refRange.max}`;
};

/** Legacy ReferenceRangeTooltip copy (Male and Female both show the same range, as legacy did). */
export function ReferenceRangeContent({ refRange }) {
  if (!refRange) return null;
  const range = rangeText(refRange);
  return (
    <span className={styles.refRange}>
      <span className={styles.refTitle}>Reference Range</span>
      <span className={styles.refLine}>
        Male: {range}
      </span>
      <span className={styles.refLine}>
        Female: {range}
      </span>
      <span className={styles.refDisclaimer}>
        Disclaimer: This range is only for reference and may vary between patients based on different conditions
      </span>
    </span>
  );
}

const TREND_TEXT = { above: "above reference range", below: "below reference range" };

export default function PathologyResultsV2() {
  const {
    pathologyResults,
    selectedTests,
    expandedCategories,
    totalSelectionCount,
    totalItemCount,
    isAllSelected,
    isMainIndeterminate,
    availableDates,
    isLoading,
    selectedDateRange,
    dateStatus,
    localSearchText,
    handleSearchChange,
    handleSearchClear,
    onDateCancel,
    onDateRangeChange,
    handleMainCheckboxChange,
    handleCategoryCheckboxChange,
    handleTestCheckboxChange,
    getValueTrend,
    handleCategoryToggle,
    handleAddToDischarge,
    isCategorySelected,
    isCategoryIndeterminate,
  } = usePathologyResultsController();

  const dateCount = availableDates.length;

  return (
    <div className={styles.pane} data-pane="pathology">
      <div className={styles.filterBar}>
        <div className={styles.search}>
          <InputBox
            size="md"
            surface="muted"
            fullWidth
            clearable
            leftIcon={<TPLibraryIcon name={AUX_ICONS.search} variant="linear" size={18} />}
            placeholder="Search by test name or category"
            aria-label="Search by test name or category"
            value={localSearchText}
            onChange={(e) => {
              // The clear button empties the field: legacy routed its clear icon to handleSearchClear.
              if (e.target.value === "") handleSearchClear();
              else handleSearchChange(e.target.value);
            }}
          />
        </div>
        <DateRangeFilterV2
          dateRange={toFilterRange(selectedDateRange)}
          dateStatus={dateStatus}
          onRangeChange={onDateRangeChange}
          onCancel={onDateCancel}
          placeholder="Filter by date"
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton layout="table" label="Loading pathology results" lines={4} />
      ) : pathologyResults.length > 0 ? (
        <ClinicalTableFrame className={styles.frame}>
          <table className={styles.table}>
            <caption className={styles.srOnly}>Pathology results</caption>
            <thead>
              <tr>
                <th scope="col" className={`${styles.th} ${styles.nameCol}`}>
                  <span className={styles.nameCell}>
                    <Checkbox
                      size="sm"
                      checked={isMainIndeterminate ? "indeterminate" : Boolean(isAllSelected)}
                      onCheckedChange={() => handleMainCheckboxChange(!isAllSelected)}
                      aria-label="Select all results"
                    />
                    <span>Name</span>
                  </span>
                </th>
                {availableDates.map((date) => (
                  <th key={date} scope="col" className={`${styles.th} ${styles.dateCol}`}>
                    {date}
                  </th>
                ))}
              </tr>
            </thead>
            {pathologyResults.map((category) => {
              const expanded = expandedCategories.includes(category.key);
              const categorySelected = isCategorySelected(category.key);
              return (
                <tbody key={category.key} className={styles.group} data-expanded={expanded || undefined}>
                  <tr className={styles.categoryRow}>
                    <th scope="rowgroup" className={`${styles.categoryCell} ${styles.nameCol}`}>
                      <span className={styles.nameCell}>
                        <Checkbox
                          size="sm"
                          checked={isCategoryIndeterminate(category.key) ? "indeterminate" : Boolean(categorySelected)}
                          onCheckedChange={() => handleCategoryCheckboxChange(category.key, !categorySelected)}
                          aria-label={`Select ${category.category}`}
                        />
                        <button
                          type="button"
                          className={styles.categoryToggle}
                          aria-expanded={expanded}
                          onClick={() => handleCategoryToggle(category.key)}
                        >
                          <span className={styles.categoryName}>{category.category}</span>
                          <span className={styles.chevron} data-open={expanded || undefined} aria-hidden="true">
                            <TPLibraryIcon name={AUX_ICONS.expand} variant="linear" size={18} />
                          </span>
                        </button>
                      </span>
                    </th>
                    {dateCount ? <td colSpan={dateCount} className={styles.categoryFill} aria-hidden="true" /> : null}
                  </tr>
                  {expanded
                    ? category.tests.map((test) => {
                        const testSelected = selectedTests.includes(test.key);
                        return (
                          <tr key={test.key} className={styles.testRow}>
                            <th scope="row" className={`${styles.testCell} ${styles.nameCol}`}>
                              <span className={styles.nameCell}>
                                <Checkbox
                                  size="sm"
                                  checked={testSelected}
                                  onCheckedChange={() => handleTestCheckboxChange(test.key, category.key, !testSelected)}
                                  aria-label={`Select ${test.name}`}
                                />
                                <span className={styles.testName}>{test.name}</span>
                                {test.refRange ? (
                                  <Tooltip content={<ReferenceRangeContent refRange={test.refRange} />} side="top" variant="light" maxWidth={280}>
                                    <button type="button" className={styles.infoButton} aria-label={`Reference range: ${test.name}`}>
                                      <TPLibraryIcon name={AUX_ICONS.info} variant="linear" size={16} />
                                    </button>
                                  </Tooltip>
                                ) : null}
                              </span>
                            </th>
                            {availableDates.map((date) => {
                              const value = test.values[date]?.value;
                              const trend = getValueTrend(value, test.refRange);
                              const flagged = trend === "above" || trend === "below";
                              return (
                                <td key={date} className={styles.valueCell} data-trend={flagged ? trend : undefined}>
                                  <span className={styles.value}>
                                    {value || EMPTY_VALUE}
                                    {flagged ? (
                                      <>
                                        <TPLibraryIcon
                                          name={trend === "above" ? AUX_ICONS.flagUp : AUX_ICONS.flagDown}
                                          variant="linear"
                                          size={16}
                                          aria-hidden="true"
                                        />
                                        <span className={styles.srOnly}>{TREND_TEXT[trend]}</span>
                                      </>
                                    ) : null}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    : null}
                </tbody>
              );
            })}
          </table>
        </ClinicalTableFrame>
      ) : (
        <EmptyState icon={AUX_ICONS.lab} title="No Pathology Results available" />
      )}

      {/* Toolbar Actions: the legacy block, verbatim (hard rule 3). The legacy fixed bottom-centre
          dock comes from `.lab-results-container .ipd-toolbar-lab-results` in labResults/styles.scss,
          which v2 does not load, so styles.toolbarDock re-creates that placement. */}
      {selectedTests.length > 0 && (
        <div className={`ipd-toolbar-lab-results ${styles.toolbarDock}`} data-v2-toolbar-dock="">
          <ToolbarActions
            showEditForm={false}
            showSelectionCount={totalSelectionCount > 0}
            showAddToDischarge={totalSelectionCount > 0}
            selectedCount={totalSelectionCount}
            totalCount={totalItemCount}
            onAddToDischarge={handleAddToDischarge}
            onPrintPreview={() => console.log("Preview")}
            onPrint={() => console.log("Print")}
            onSettings={() => console.log("Settings")}
            onDownload={() => console.log("Download")}
          />
        </div>
      )}
    </div>
  );
}
