/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Activity Logs v2 parity (docs/ipd-v2/parity/lab-records-activity.md): columns in legacy order,
 * the same search filter as legacy (status, info, user), IST date / time from the shared
 * controller shown as "dd Mon'yy" and 12-hour time, "-" empties, the legacy empty copy, and the
 * legacy view still rendering through the same controller.
 */
import React from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderV2 } from "../../__tests__/testUtils";
import ActivityLogsV2, { displayLogDate, displayLogTime } from "../ActivityLogsV2";
import ActivityLogs from "../../../patientDetails/components/ActivityLogs";

const LOGS = [
  { _id: "a1", status: "Admitted", datetime: "04-12-2026 08:35 AM", info: ["Bed 12 allotted", "Ward: General"], doctor: { name: "Dr. Asha Rao" } },
  { _id: "a2", status: "Progress note added", datetime: "05-12-2026 01:10 PM", info: ["Note saved"], doctor: { name: "Dr. Vikram Shah" } },
  { _id: "a3", status: "", datetime: "", info: [], doctor: null },
  { _id: "a4", status: "Transferred", datetime: "bad value 10:00", info: ["A very long info line that should wrap inside the cell and never be truncated at any width"], doctor: { name: "Dr. Mei" } },
];

const bodyRows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);

describe("ActivityLogsV2", () => {
  test("renders inside a v2 ScopeRoot with the legacy columns in order", () => {
    const { container } = renderV2(<ActivityLogsV2 logs={LOGS} />);
    expect(container.querySelector('[data-ipd-v2="activity-logs-preview"]')).not.toBeNull();
    const headers = within(screen.getByRole("table")).getAllByRole("columnheader").map((th) => th.textContent);
    expect(headers).toEqual(["#", "Status", "Date & Time", "Info", "User"]);
    expect(bodyRows()).toHaveLength(4);
  });

  test("shows IST date and 12-hour time from the controller, every info line and the user", () => {
    renderV2(<ActivityLogsV2 logs={LOGS} />);
    const first = bodyRows()[0];
    // 08:35 AM UTC is 02:05 PM IST (legacy utcOffset(330)).
    expect(within(first).getByText("04 Dec'26")).toBeInTheDocument();
    expect(within(first).getByText("2:05 PM")).toBeInTheDocument();
    expect(within(first).getByText("Bed 12 allotted")).toBeInTheDocument();
    expect(within(first).getByText("Ward: General")).toBeInTheDocument();
    expect(within(first).getByText("Dr. Asha Rao")).toBeInTheDocument();
  });

  test("empty values show '-' and unparseable dates are shown as received", () => {
    renderV2(<ActivityLogsV2 logs={LOGS} />);
    const empty = bodyRows()[2];
    expect(within(empty).getAllByText("-").length).toBeGreaterThanOrEqual(3);
    const odd = bodyRows()[3];
    expect(within(odd).getByText("bad")).toBeInTheDocument();
    expect(within(odd).getByText("value 10:00")).toBeInTheDocument();
  });

  test("search filters by status, info and user exactly like legacy", () => {
    renderV2(<ActivityLogsV2 logs={LOGS} />);
    const input = screen.getByPlaceholderText("Search by status, info or user");
    expect(input).toHaveAttribute("aria-label", "Search by status, info or user");
    fireEvent.change(input, { target: { value: "vikram" } });
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText("Progress note added")).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "ward" } });
    expect(bodyRows()).toHaveLength(1);
    fireEvent.change(input, { target: { value: "nothing matches" } });
    expect(screen.getByText("No activity logs available.")).toBeInTheDocument();
  });

  test("legacy view filters to the same rows through the shared controller", () => {
    const { container, unmount } = renderV2(<ActivityLogs logs={LOGS} />);
    const input = container.querySelector(".activity-logs-card__search input");
    fireEvent.change(input, { target: { value: "vikram" } });
    const legacyRows = container.querySelectorAll(".activity-logs-table__row:not(.activity-logs-table__head)");
    expect(legacyRows).toHaveLength(1);
    expect(legacyRows[0].textContent).toContain("05-12-2026");
    expect(legacyRows[0].textContent).toContain("06:40 PM");
    unmount();
  });

  test("empty list shows the legacy copy; non-array logs are tolerated", () => {
    renderV2(<ActivityLogsV2 logs={null} />);
    expect(screen.getByText("No activity logs available.")).toBeInTheDocument();
  });

  test("display helpers", () => {
    expect(displayLogDate("04-12-2026")).toBe("04 Dec'26");
    expect(displayLogDate("-")).toBe("-");
    expect(displayLogTime("02:05 PM")).toBe("2:05 PM");
    expect(displayLogTime("")).toBe("");
  });
});
