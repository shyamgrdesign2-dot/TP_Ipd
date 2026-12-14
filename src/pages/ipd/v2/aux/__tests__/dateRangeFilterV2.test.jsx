/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * DateRangeFilterV2 glue: the DS DatePicker change event is turned into the legacy antd
 * (dates, ["DD-MM-YYYY", "DD-MM-YYYY"]) pair the lab controllers parse; a cleared picker calls
 * onCancel; the picker value is a preset id when the controller derived a preset status, else the
 * range; the value keeps its identity across renders with an equal range (SPEC.md 17.6).
 */
import React from "react";
import { render } from "@testing-library/react";
import DateRangeFilterV2, { RANGE_PRESETS, fromIsoDay, toDisplayDate } from "../DateRangeFilterV2";
import { shortRangeLabel, shortLabelProps } from "../../kit/DateRangeFilter";

const pickerProps = [];
jest.mock("@dhspl-tatvacare/tesseract-ui", () => ({
  ...jest.requireActual("@dhspl-tatvacare/tesseract-ui"),
  DatePicker: (props) => {
    pickerProps.push(props);
    return <div data-testid="picker" />;
  },
}));

const last = () => pickerProps[pickerProps.length - 1];

beforeEach(() => {
  pickerProps.length = 0;
});

describe("DateRangeFilterV2", () => {
  test("keeps the legacy labels, presets and footer wording", () => {
    render(<DateRangeFilterV2 dateRange={null} dateStatus={null} onRangeChange={jest.fn()} onCancel={jest.fn()} />);
    expect(RANGE_PRESETS.map((p) => p.label)).toEqual(["Today", "Yesterday", "Last 7 Days", "Last Month", "Custom range"]);
    expect(last()).toMatchObject({
      mode: "range",
      placeholder: "Filter by date",
      applyLabel: "Apply Filter",
      clearLabel: "Clear Filter",
      commitMode: "apply",
      value: null,
    });
  });

  test("an applied range feeds the controller the legacy (dates, dateStrings) pair", () => {
    const onRangeChange = jest.fn();
    render(<DateRangeFilterV2 dateRange={null} dateStatus={null} onRangeChange={onRangeChange} onCancel={jest.fn()} />);
    const start = new Date(2026, 11, 1);
    const end = new Date(2026, 11, 4);
    last().onChange({ mode: "range", start, end });
    expect(onRangeChange).toHaveBeenCalledWith([start, end], ["01-12-2026", "04-12-2026"]);
  });

  test("a cleared picker calls onCancel (legacy Clear Filter)", () => {
    const onCancel = jest.fn();
    const onRangeChange = jest.fn();
    render(<DateRangeFilterV2 dateRange={{ startDate: "2026-12-01", endDate: "2026-12-04" }} dateStatus={null} onRangeChange={onRangeChange} onCancel={onCancel} />);
    last().onChange({ mode: "range", start: null, end: null });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onRangeChange).not.toHaveBeenCalled();
  });

  test("value is the preset id for a preset status, else a stable range", () => {
    const { rerender } = render(
      <DateRangeFilterV2 dateRange={{ startDate: "2026-12-07", endDate: "2026-12-07" }} dateStatus={1} onRangeChange={jest.fn()} onCancel={jest.fn()} />
    );
    expect(last().value).toBe("today");
    rerender(<DateRangeFilterV2 dateRange={{ startDate: "2026-12-01", endDate: "2026-12-04" }} dateStatus={null} onRangeChange={jest.fn()} onCancel={jest.fn()} />);
    const first = last().value;
    expect(first).toEqual({ start: fromIsoDay("2026-12-01"), end: fromIsoDay("2026-12-04") });
    // A fresh but equal range object keeps the same value identity.
    rerender(<DateRangeFilterV2 dateRange={{ startDate: "2026-12-01", endDate: "2026-12-04" }} dateStatus={null} onRangeChange={jest.fn()} onCancel={jest.fn()} />);
    expect(last().value).toBe(first);
  });

  test("display date helper matches the legacy DD-MM-YYYY picker format", () => {
    expect(toDisplayDate(new Date(2026, 0, 5))).toBe("05-01-2026");
  });
});

describe("short range label (hero chip)", () => {
  const now = new Date(2026, 11, 9);
  const d = (y, m, day) => new Date(y, m - 1, day);

  test("same month, across months, one day, and across years", () => {
    expect(shortRangeLabel(d(2026, 12, 1), d(2026, 12, 7), now)).toBe("1-7 Dec");
    expect(shortRangeLabel(d(2026, 11, 28), d(2026, 12, 5), now)).toBe("28 Nov-5 Dec");
    expect(shortRangeLabel(d(2026, 12, 5), d(2026, 12, 5), now)).toBe("5 Dec");
    expect(shortRangeLabel(d(2025, 12, 28), d(2026, 1, 3), now)).toBe("28 Dec 2025-3 Jan 2026");
  });

  test("only a custom range gets the short label; presets keep the DS text", () => {
    expect(shortLabelProps("last-7")).toEqual({});
    expect(shortLabelProps(null)).toEqual({});
    const props = shortLabelProps({ start: d(2026, 12, 1), end: d(2026, 12, 7) });
    expect(props["data-short-label"]).toBe("1-7 Dec");
    expect(props.style["--v2-short-label"]).toBe('"1-7 Dec"');
  });

  test("the filter wrapper carries the short label for a custom range", () => {
    const { container } = render(
      <DateRangeFilterV2
        dateRange={{ startDate: "2026-12-01", endDate: "2026-12-07" }}
        dateStatus={null}
        onRangeChange={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    expect(container.firstChild.getAttribute("data-short-label")).toBe("1-7 Dec");
  });
});
