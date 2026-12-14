import React, { useState } from "react";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import IpdActiveFilterBar from "../IpdActiveFilterBar";
import FilterControls from "../../inPatients/components/FilterControls";
import FilterDropdown from "../../inPatients/components/FilterDropdown";
import DateRangeFilter from "../../components/DateRangeFilter";

// Keep application state, callbacks and Ant date normalization real. Only the
// design-system primitives are replaced because its bundle is shipped as ESM.
jest.mock("@dhspl-tatvacare/tesseract-ui", () => {
  const React = require("react");
  return {
    Button: React.forwardRef(({ children, onClick, disabled, "aria-label": label, "aria-expanded": expanded, "data-ipd-filter-trigger": trigger, className }, ref) => (
      <button ref={ref} type="button" onClick={onClick} disabled={disabled} aria-label={label} aria-expanded={expanded} data-ipd-filter-trigger={trigger} className={className}>{children}</button>
    )),
    Chip: ({ label, onDelete, "data-ipd-filter-chip": id }) => <span data-ipd-filter-chip={id}>{label}{onDelete && <button type="button" aria-label="Remove" onClick={onDelete}>×</button>}</span>,
    InputBox: ({ leftIcon, rightIcon, value, onChange, onFocus, onBlur, placeholder, className }) => <span className={className}><input value={value} onChange={onChange} onFocus={onFocus} onBlur={onBlur} placeholder={placeholder} />{rightIcon}</span>,
    TPIcon: () => null,
    TPLibraryIcon: () => null,
  };
});

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", { writable: true, value: () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }) });
});

const removeChip = (id) => fireEvent.click(within(document.querySelector(`[data-ipd-filter-chip="${id}"]`)).getByRole("button", { name: "Remove" }));

test("empty applied state renders no filter bar", () => {
  render(<IpdActiveFilterBar items={[]} />);
  expect(screen.queryByRole("region", { name: "Applied filters" })).not.toBeInTheDocument();
});

test("removing a chip preserves other filters and restores keyboard focus", async () => {
  function Harness() {
    const [ids, setIds] = useState(["doctor", "ward"]);
    return <div><button data-ipd-filter-trigger="">Filters</button><IpdActiveFilterBar items={ids.map(id => ({ id, label: id, onRemove: () => setIds(list => list.filter(value => value !== id)) }))} /></div>;
  }
  render(<Harness />);
  removeChip("doctor");
  expect(document.querySelector('[data-ipd-filter-chip="doctor"]')).toBeNull();
  expect(within(document.querySelector('[data-ipd-filter-chip="ward"]')).getByRole("button")).toHaveFocus();
  removeChip("ward");
  await waitFor(() => expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus());
});

const baseProps = {
  searchQuery: "", onSearchChange: () => {}, onSearchClear: () => {},
  doctors: [{ id: 1, name: "Ada" }, { id: 2, name: "Ben" }],
  wards: [{ id: "w", title: "Ward A" }],
  selectedDoctors: [], selectedWards: [], onDoctorFilterChange: () => {}, onWardFilterChange: () => {},
  dateRange: null, pickerModal: false, onDateRangeChange: () => {}, onDatePickerToggle: () => {}, onDateCancel: () => {},
  onClearAllFilters: () => {},
};

test("list chips show applied search, not the pending input draft, and respect hidden filters", () => {
  render(<FilterControls {...baseProps} searchQuery="new draft" appliedSearchQuery="previous applied" selectedDoctors={[1]} selectedWards={["w"]} showDoctorFilter={false} showWardFilter={false} />);
  expect(screen.getByPlaceholderText("Search by Patient Name/ID/Mobile/Bed no")).toHaveValue("new draft");
  const bar = screen.getByRole("region", { name: "Applied filters" });
  expect(bar).toHaveTextContent("Search: previous applied");
  expect(bar).not.toHaveTextContent("new draft");
  expect(bar).not.toHaveTextContent("Doctor:");
  expect(bar).not.toHaveTextContent("Ward:");
});

test("per-doctor removal and Clear all preserve callback ownership", () => {
  const doctorChange = jest.fn(), wardChange = jest.fn(), dateClear = jest.fn(), clearAll = jest.fn();
  render(<FilterControls {...baseProps} selectedDoctors={[1, 2]} selectedWards={["w"]} dateRange={{ startDate: "2026-12-01", endDate: "2026-12-03" }} onDoctorFilterChange={doctorChange} onWardFilterChange={wardChange} onDateCancel={dateClear} onClearAllFilters={clearAll} />);
  removeChip("Doctor-1");
  expect(doctorChange).toHaveBeenCalledWith([2]);
  expect(wardChange).not.toHaveBeenCalled();
  expect(dateClear).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(clearAll).toHaveBeenCalledTimes(1);
  expect(doctorChange).toHaveBeenCalledTimes(1);
});

test("doctor dropdown drafts are discarded on Escape and commit only on Apply", () => {
  const apply = jest.fn();
  function Harness() {
    const [selected, setSelected] = useState([]);
    return <FilterDropdown title="Doctors" placeholder="All Doctors" items={baseProps.doctors} selectedItems={selected} onFilterChange={values => { apply(values); setSelected(values); }} />;
  }
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "All Doctors" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Ada" }));
  expect(apply).not.toHaveBeenCalled();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "Doctors" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "All Doctors" }));
  expect(screen.getByRole("checkbox", { name: "Ada" })).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Ben" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply Filter (1)" }));
  expect(apply).toHaveBeenLastCalledWith([2]);
  fireEvent.click(screen.getByRole("button", { name: "Ben" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Ben" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply Filter" }));
  expect(apply).toHaveBeenLastCalledWith([]);
});

test("date filter displays the applied Redux tuple without changing its callback shape", () => {
  const onChange = jest.fn();
  render(<DateRangeFilter dateRange={["2026-12-01", "2026-12-03"]} isOpen={false} onRangeChange={onChange} onToggleModal={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole("button", { name: "01-12-2026 - 03-12-2026" })).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});
