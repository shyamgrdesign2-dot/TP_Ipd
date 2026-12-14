import popupStyles from "../presentation/IpdPopup.module.scss";
import React, { useMemo, useRef, useEffect } from "react";
import { DatePicker } from "antd";
import { Button, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "../presentation/IpdFilters.module.scss";
import { ipdPickerAlignment } from "../presentation/ipdPickerAlignment";
import dayjs from "dayjs";
import './DateRangeFilter.scss';
const { RangePicker } = DatePicker;

const DATE_FORMAT = "YYYY-MM-DD";
const DISPLAY_FORMAT = "DD-MM-YYYY";

const DateRangeFilter = ({
  dateRange: inputDateRange,
  dateStatus,
  isOpen,
  onRangeChange,
  onToggleModal,
  onCancel,
  disabledDate,
  className = "",
  placeholder = "Filter by date",
  wrapperClassName = "",
}) => {
  const containerRef = useRef(null);
  // Some existing consumers store the same applied range as a tuple. Normalize
  // only presentation; onRangeChange continues receiving the original picker args.
  const dateRange = useMemo(() => Array.isArray(inputDateRange)
    ? (inputDateRange[0] && inputDateRange[1] ? { startDate: inputDateRange[0], endDate: inputDateRange[1] } : null)
    : inputDateRange, [inputDateRange]);

  // Handle clicks outside the component to close the calendar
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isOpen) {
        // Check if click is outside the container
        const isOutsideContainer =
          containerRef.current && !containerRef.current.contains(event.target);

        // Check if click is on the calendar popup (Ant Design renders it with specific classes)
        const isOnCalendarPopup =
          event.target.closest(".ant-picker-dropdown") ||
          event.target.closest(".ant-picker-panel") ||
          event.target.closest(".ant-picker-range-wrapper");

        // Only close if clicking outside container AND not on calendar popup
        if (isOutsideContainer && !isOnCalendarPopup) {
          onToggleModal();
        }
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onToggleModal]);

  // Memoize presets to avoid recreation on every render
  const rangePresets = useMemo(
    () => [
      {
        label: <div className={dateStatus === 1 ? "active" : ""}>Today</div>,
        value: [dayjs(), dayjs().endOf("day")],
      },
      {
        label: (
          <div className={dateStatus === 2 ? "active" : ""}>Yesterday</div>
        ),
        value: [dayjs().add(-1, "d"), dayjs()],
      },
      {
        label: (
          <div className={dateStatus === 3 ? "active" : ""}>Last 7 Days</div>
        ),
        value: [dayjs().add(-7, "d"), dayjs()],
      },
      {
        label: (
          <div className={dateStatus === 4 ? "active" : ""}>Last Month</div>
        ),
        value: [dayjs().add(-1, "M"), dayjs()],
      },
      {
        label: (
          <div
            className={!dateStatus ? "active" : ""}
            onClick={() => onRangeChange(null)}
          >
            Custom range
          </div>
        ),
        value: null,
      },
    ],
    [dateStatus, onRangeChange]
  );

  // Helper function - kept simple and inline
  const formatDateRange = () => {
    if (!dateRange) {
      if (placeholder) return placeholder;
    }

    const statusLabels = {
      1: "Today",
      2: "Yesterday",
      3: "Last 7 Days",
      4: "Last month",
    };

    return (
      statusLabels[dateStatus] ||
      `${dayjs(dateRange.startDate).format(DISPLAY_FORMAT)} - ${dayjs(
        dateRange.endDate
      ).format(DISPLAY_FORMAT)}`
    );
  };

  // Compute picker value - kept as useMemo for performance
  const pickerValue = useMemo(() => {
    if (!dateRange) {
      return null;
    }

    return [
      dayjs(dateRange.startDate, DATE_FORMAT),
      dayjs(dateRange.endDate, DATE_FORMAT),
    ];
  }, [dateRange]);

  return (
    <div
      ref={containerRef}
      className={`massage-date-wrapper ${wrapperClassName}`}
      onKeyDown={(event) => {
        if (!isOpen || event.key !== "Escape") return;
        event.stopPropagation();
        onToggleModal();
        containerRef.current?.querySelector("[data-ipd-filter-trigger]")?.focus();
      }}
    >
      <Button
        variant="solid" theme="neutral" size="sm"
        className={`${styles.trigger} ${className} ${dateRange ? "filter-active" : ""}`}
        data-ipd-filter-trigger="" data-ipd-filter-kind="date" data-applied={!!dateRange}
        aria-haspopup="dialog" aria-expanded={isOpen} aria-label={formatDateRange()}
        onClick={onToggleModal}
        leftIcon={<TPIcon name="calendar-2" size={16} />}
        rightIcon={<TPIcon name="chevron-down" size={16} className={styles.chevron} />}
      >
        {!dateRange && placeholder === "Filter by Admitted Date" ? <><span className={styles.dateFull}>{placeholder}</span><span className={styles.dateCompact}>Admitted date</span></> : formatDateRange()}
      </Button>

      <RangePicker
        disabledDate={disabledDate}
        open={isOpen}
        presets={rangePresets}
        format={DISPLAY_FORMAT}
        onChange={onRangeChange}
        popupAlign={ipdPickerAlignment}
        popupClassName={`massage-date ${popupStyles.scope} ${styles.rangePopup}`}
        className={`massage-input ${styles.pickerAnchor}`}
        inputReadOnly
        tabIndex={isOpen ? 0 : -1}
        value={pickerValue}
        renderExtraFooter={() => (
          <div className={styles.rangeFooter}>
            <div>
              {dateRange ? (
                <>
                  {dayjs(dateRange.startDate).format(DISPLAY_FORMAT)} -{" "}
                  {dayjs(dateRange.endDate).format(DISPLAY_FORMAT)}
                </>
              ) : (
                "No dates selected"
              )}
            </div>
            <div className={styles.rangeActions}>
              <Button size="sm" variant="link" theme="neutral" onClick={onCancel}>
                <span className="clear-filter">Clear Filter</span>
              </Button>
              <Button size="sm" variant="solid" theme="primary" onClick={onToggleModal}>
                Apply Filter
              </Button>
            </div>
          </div>
        )}
        placeholder={placeholder}
      />
    </div>
  );
};

export default DateRangeFilter;
