import React from "react";
import dayjs from "dayjs";
import IpdActiveFilterBar from "../../presentation/IpdActiveFilterBar";
import { withDr } from "../../presentation/ipdNames";
import styles from "../../presentation/IpdFilters.module.scss";
import SearchInput from "./SearchInput";
import FilterDropdown from "./FilterDropdown";
import DateRangeFilter from "../../components/DateRangeFilter";

const FilterControls = ({
  searchQuery,
  appliedSearchQuery = searchQuery.trim(),
  onSearchChange,
  onSearchClear,
  doctors,
  wards,
  onDoctorFilterChange,
  onWardFilterChange,
  selectedDoctors,
  selectedWards,
  dateRange,
  dateStatus,
  pickerModal,
  onDateRangeChange,
  onDatePickerToggle,
  onDateCancel,
  disabledDate,
  filterResetKey,
  onClearAllFilters,
  showDoctorFilter = true,
  showWardFilter = true,
}) => {
  const selected = (ids, options, label, onChange, format = (name) => name) => (ids || []).map((id) => {
    const option = (options || []).find((item) => String(item.id) === String(id));
    const name = option?.name || option?.title;
    return {
      id: `${label}-${id}`,
      label,
      value: name ? format(name) : String(id),
      onRemove: () => onChange(ids.filter((value) => String(value) !== String(id))),
    };
  });
  const items = [
    ...(showDoctorFilter ? selected(selectedDoctors, doctors, "Doctor", onDoctorFilterChange, withDr) : []),
    ...(showWardFilter ? selected(selectedWards, wards, "Ward", onWardFilterChange) : []),
    dateRange && { id: "admitted-date", label: "Admitted", value: `${dayjs(dateRange.startDate).format("DD MMM YYYY")} to ${dayjs(dateRange.endDate).format("DD MMM YYYY")}`, onRemove: onDateCancel },
    appliedSearchQuery && { id: "search", label: "Search", value: appliedSearchQuery, onRemove: onSearchClear },
  ].filter(Boolean);
  return (
  <div className={`ipd-filter-controls ${styles.controls}`}>
    <div className={styles.toolbar} data-ipd-hscroll="">
    <div className={styles.search}>
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        onClear={onSearchClear}
        placeholder={"Search by Patient Name/ID/Mobile/Bed no"}
      />
    </div>
      <div className={styles.actions}>
        {showDoctorFilter && (
          <FilterDropdown
            key={`doctor-filter-${filterResetKey}`}
            title="Filter by Doctors"
            placeholder="All Doctors"
            items={doctors}
            formatName={withDr}
            onFilterChange={onDoctorFilterChange}
            searchPlaceholder="Search by doctor's name"
            selectedItems={selectedDoctors}
          />
        )}

        {showWardFilter && (
          <FilterDropdown
            key={`ward-filter-${filterResetKey}`}
            title="Filter by Wards"
            placeholder="All Wards"
            items={wards}
            onFilterChange={onWardFilterChange}
            searchPlaceholder="Search by ward name"
            selectedItems={selectedWards}
          />
        )}

        <DateRangeFilter
          dateRange={dateRange}
          dateStatus={dateStatus}
          isOpen={pickerModal}
          onRangeChange={onDateRangeChange}
          onToggleModal={onDatePickerToggle}
          onCancel={onDateCancel}
          disabledDate={disabledDate}
          placeholder="Filter by Admitted Date"
        />

      </div>
    </div>
    <IpdActiveFilterBar items={items} onClearAll={onClearAllFilters} />
  </div>
  );
};

export default FilterControls;
