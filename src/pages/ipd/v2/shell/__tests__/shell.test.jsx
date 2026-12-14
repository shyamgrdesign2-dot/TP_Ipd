/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
import fs from "fs";
import path from "path";
import React from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderV2 } from "../../__tests__/testUtils";
import PatientWorkspaceLayoutV2, { DEFAULT_EMPTY_TEXT, genderAgeLine, initialActiveId } from "../PatientWorkspaceLayoutV2";
import DischargeHeaderSlotV2 from "../DischargeHeaderSlotV2";
import RecordLockedNoticeV2 from "../RecordLockedNoticeV2";
import WorkspaceContentV2 from "../WorkspaceContentV2";
import { ALL_SHELL_ICON_NAMES, RAIL_ICON_BY_ID, railIconFor, SHELL_ICONS } from "../shellIcons";
import { badgeColorForLegacyTag, cleanWardBed, identityFacts, recordLockedCopy, toOverflowItems } from "../shellHelpers";

const EM_DASH = String.fromCharCode(0x2014);

/* IPD.PATIENT_DETAILS_MENU ids and names (src/utils/constants.js), as the host passes them. */
const MENU = [
  { id: "assessment", name: "Admission Assessment", showAddCTA: false },
  { id: "progress", name: "Progress Notes", showAddCTA: true, emptyStateText: "for this admission" },
  { id: "consultantNotes", name: "Consultant Notes" },
  { id: "otNotes", name: "OT Notes" },
  { id: "crossReferral", name: "Cross Referral" },
  { id: "labResults", name: "Lab Results" },
  { id: "records", name: "Medical Records" },
  { id: "activityLogs", name: "Activity Logs" },
  { id: "billing", name: "IPD Billing" },
  { id: "dischargeSummary", name: "Discharge Summary" },
  { id: "opd", name: "OPD Visit History" },
  { id: "certificate", name: "Certificate" },
];

const menu = (activeId, extra = {}) =>
  MENU.map((item) => ({ ...item, isActive: item.id === activeId, showAddOption: true, ...(extra[item.id] || {}) }));

const baseProps = (overrides = {}) => ({
  items: menu("progress"),
  onRequestClose: jest.fn(),
  onHandleSelect: jest.fn(),
  onActiveItemChange: jest.fn(),
  fullName: "Asha Rao",
  gender: "Female",
  age: "18",
  wardBedNumber: "General Ward - B12",
  consultant: "Dr. Mehta",
  admittedOn: "04 Dec 2026",
  identifier: "PAT0889",
  identifierLabel: "Patient ID",
  ...overrides,
});

/* ---- Pure helpers ------------------------------------------------------------------------- */

describe("shell helpers", () => {
  test("cleanWardBed drops the missing parts the host template produces", () => {
    expect(cleanWardBed("undefined - undefined")).toBe("");
    expect(cleanWardBed("General Ward - undefined")).toBe("General Ward");
    expect(cleanWardBed("General Ward - B12")).toBe("General Ward - B12");
    expect(cleanWardBed(null)).toBe("");
  });

  test("identityFacts keeps reading order and skips empty facts", () => {
    const facts = identityFacts({
      identifier: "PAT0889",
      identifierLabel: "UHID",
      wardBedNumber: "undefined - undefined",
      consultant: "Dr. Mehta",
      admittedOn: "",
    });
    expect(facts.map((f) => f.label)).toEqual(["UHID", "Consultant"]);
  });

  test("record-locked copy is the legacy wording without the em dash", () => {
    expect(recordLockedCopy({ recordLabel: "progress notes", discharged: true })).toBe(
      "Patient discharged: progress notes is view & print only",
    );
    expect(recordLockedCopy({ recordLabel: "progress notes", discharged: false })).toBe(
      "Hospital billing is cleared: progress notes is locked (print only)",
    );
    expect(recordLockedCopy({ recordLabel: "summary", lockedLabel: "the summary", discharged: true })).toBe(
      "Patient discharged: summary is view & print only",
    );
    expect(recordLockedCopy({ recordLabel: "summary", lockedLabel: "the summary", discharged: false })).toBe(
      "Hospital billing is cleared: the summary is locked (print only)",
    );
  });

  test("legacy antd Tag colours map to Tesseract Badge colours", () => {
    expect(badgeColorForLegacyTag("green")).toBe("success");
    expect(badgeColorForLegacyTag("blue")).toBe("primary");
    expect(badgeColorForLegacyTag("default")).toBe("neutral");
  });

  test("overflow keeps every legacy item and lists destructive ones last", () => {
    const noop = () => {};
    const items = toOverflowItems([
      { key: "revoke-ds", label: "Revoke Approval", onClick: noop },
      { key: "cancel-ds", label: "Cancel Discharge", onClick: noop },
      { key: "create-draft-revision", label: "Create New Version", onClick: noop },
    ]);
    expect(items.map((i) => i.label)).toEqual(["Create New Version", "Revoke Approval", "Cancel Discharge"]);
    expect(items.map((i) => i.danger)).toEqual([false, true, true]);
  });
});

/* ---- Icons -------------------------------------------------------------------------------- */

function installedIconNames() {
  const dist = path.join(process.cwd(), "node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
  const src = fs.readFileSync(dist, "utf8");
  const at = src.indexOf("3-dots-circle,3-dots-more");
  return new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/).filter(Boolean));
}

describe("shell icons", () => {
  test("every shell icon exists in the installed library", () => {
    const installed = installedIconNames();
    expect(ALL_SHELL_ICON_NAMES.filter((n) => !installed.has(n))).toEqual([]);
  });

  test("every workspace tab has its own icon", () => {
    MENU.forEach((item) => expect(RAIL_ICON_BY_ID[item.id]).toBeTruthy());
    const names = Object.values(RAIL_ICON_BY_ID);
    expect(new Set(names).size).toBe(names.length);
    expect(railIconFor("unknown")).toBe(SHELL_ICONS.fallback);
  });
});

/* ---- Layout ------------------------------------------------------------------------------- */

describe("PatientWorkspaceLayoutV2", () => {
  test("initial active id follows the remote rule", () => {
    expect(initialActiveId([{ id: "a" }, { id: "b" }])).toBe("a");
    expect(initialActiveId([{ id: "a", isActive: false }, { id: "b", isActive: true }])).toBe("b");
    expect(initialActiveId([])).toBeUndefined();
  });

  test("identity bar: back, name, Female, 18Y line, ward, consultant, admitted on", () => {
    const props = baseProps();
    renderV2(<PatientWorkspaceLayoutV2 {...props} />);
    const identity = screen.getByRole("banner");
    expect(within(identity).getByText("Asha Rao")).toBeInTheDocument();
    expect(within(identity).getByText("Female, 18Y")).toBeInTheDocument();
    expect(within(identity).queryByText(/Patient ID/)).not.toBeInTheDocument();
    // Label and value are separate spans (label quiet, value strong); read each fact as a whole.
    const facts = within(identity)
      .getAllByRole("listitem")
      .map((item) => item.textContent.replace(/\s+/g, " ").trim());
    expect(facts).toEqual(["General Ward - B12", "Consultant: Dr. Mehta", "Admitted on: 04 Dec 2026"]);
    fireEvent.click(within(identity).getByRole("button", { name: "Go back" }));
    expect(props.onRequestClose).toHaveBeenCalledTimes(1);
  });

  test("genderAgeLine reads like the legacy header", () => {
    expect(genderAgeLine("F", "18Y")).toBe("Female, 18Y");
    expect(genderAgeLine("male", "")).toBe("Male");
    expect(genderAgeLine("", "y")).toBe("");
  });

  test("ABHA mark only with showAbhaLogo and a url; empty ward is not drawn", () => {
    const { rerender } = renderV2(
      <PatientWorkspaceLayoutV2 {...baseProps({ wardBedNumber: "undefined - undefined", showAbhaLogo: true, abhaLogoUrl: "abha.svg" })} />,
    );
    expect(screen.getByAltText("ABHA")).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
    rerender(<PatientWorkspaceLayoutV2 {...baseProps({ showAbhaLogo: false, abhaLogoUrl: "abha.svg" })} />);
    expect(screen.queryByAltText("ABHA")).not.toBeInTheDocument();
  });

  test("rail lists every menu item in order and selecting calls both host callbacks", () => {
    const props = baseProps();
    renderV2(<PatientWorkspaceLayoutV2 {...props} />);
    const rail = screen.getByRole("navigation", { name: "Patient workspace sections" });
    const text = rail.textContent;
    let cursor = -1;
    MENU.forEach((item) => {
      const at = text.indexOf(item.name, cursor + 1);
      expect(at).toBeGreaterThan(cursor);
      cursor = at;
    });
    fireEvent.click(within(rail).getByText("OT Notes"));
    expect(props.onActiveItemChange).toHaveBeenCalledWith(expect.objectContaining({ id: "otNotes" }));
    expect(props.onHandleSelect).toHaveBeenCalledWith("otNotes");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("OT Notes");
  });

  test("hero strip: title, header actions and the Add CTA", () => {
    const ctaClick = jest.fn();
    const contentHeaderActions = jest.fn(() => <button type="button">Write Notes</button>);
    renderV2(
      <PatientWorkspaceLayoutV2
        {...baseProps({ items: menu("progress", { progress: { ctaClick } }), showAddCTA: true, contentHeaderActions, renderContent: () => <p>content</p> })}
      />,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Progress Notes");
    expect(screen.getByRole("button", { name: "Write Notes" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Progress Notes" }));
    expect(ctaClick).toHaveBeenCalledTimes(1);
  });

  test("content: renderContent gets the active item", () => {
    const renderContent = jest.fn((item) => <p>tab {item.id}</p>);
    renderV2(<PatientWorkspaceLayoutV2 {...baseProps({ renderContent })} />);
    expect(screen.getByText("tab progress")).toBeInTheDocument();
    expect(renderContent).toHaveBeenCalledWith(expect.objectContaining({ id: "progress", isActive: true }));
  });

  test("loading state replaces the spinner; Write Notes empty state when given", () => {
    const { rerender } = renderV2(<PatientWorkspaceLayoutV2 {...baseProps({ loading: true })} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading Progress Notes");
    rerender(<PatientWorkspaceLayoutV2 {...baseProps({ renderEmpty: () => <p>write notes empty</p> })} />);
    expect(screen.getByText("write notes empty")).toBeInTheDocument();
  });

  test("default empty state: Add + title, item text, CTA only with showAddOption", () => {
    const ctaClick = jest.fn();
    const { rerender } = renderV2(
      <PatientWorkspaceLayoutV2 {...baseProps({ items: menu("progress", { progress: { ctaClick } }) })} />,
    );
    expect(screen.getByText("for this admission")).toBeInTheDocument();
    const add = screen.getAllByRole("button", { name: "Add Progress Notes" });
    fireEvent.click(add[add.length - 1]);
    expect(ctaClick).toHaveBeenCalled();

    rerender(
      <PatientWorkspaceLayoutV2 {...baseProps({ items: menu("otNotes", { otNotes: { showAddOption: false } }) })} />,
    );
    expect(screen.queryByRole("button", { name: "Add OT Notes" })).not.toBeInTheDocument();
  });

  test("default empty text matches the remote fallback", () => {
    renderV2(<PatientWorkspaceLayoutV2 {...baseProps({ items: menu("otNotes") })} />);
    expect(screen.getByText("Chief complaints, Findings, Vital parameters etc.")).toBeInTheDocument();
    expect(DEFAULT_EMPTY_TEXT).toBeTruthy();
  });

  test("one scroll owner wraps the content", () => {
    const { container } = renderV2(<PatientWorkspaceLayoutV2 {...baseProps({ renderContent: () => <p>x</p> })} />);
    expect(container.querySelectorAll("[data-shell-scroll]")).toHaveLength(1);
    expect(container.querySelector('[data-ipd-v2="workspace-shell"]')).toBeInTheDocument();
  });

  test("no em dash in rendered copy", () => {
    const { container } = renderV2(<PatientWorkspaceLayoutV2 {...baseProps({ items: menu("otNotes") })} />);
    expect(container.textContent.includes(EM_DASH)).toBe(false);
  });
});

/* ---- Discharge summary header slot ------------------------------------------------------- */

const statusLabelFor = (status, isDischarged = false) => {
  if (isDischarged) return "Discharged";
  return status === "Approved" ? "Approved" : status === "Pending" ? "Approval Pending" : "Draft";
};
const statusColorFor = (status, isDischarged = false) => (isDischarged || status === "Approved" ? "green" : "default");

const slotProps = (overrides = {}) => ({
  versions: [
    { version: 1, status: "Approved" },
    { version: 3, status: "Draft" },
    { version: 2, status: "Pending" },
  ],
  versionsNotFound: false,
  latestVersion: 3,
  onVersionSelect: jest.fn(),
  displayStatus: "Draft",
  isDischarged: false,
  statusLabelFor,
  statusColorFor,
  primaryAction: null,
  moreActions: [],
  ...overrides,
});

describe("DischargeHeaderSlotV2", () => {
  test("renders nothing when versions are not found and there is no action", () => {
    const { container } = renderV2(<DischargeHeaderSlotV2 {...slotProps({ versionsNotFound: true, versions: [] })} />);
    expect(container.querySelector('[data-shell="ds-header-slot"]')).toBeNull();
  });

  test("version picker (latest first) carries the status: trigger and each option", () => {
    const props = slotProps();
    renderV2(<DischargeHeaderSlotV2 {...props} />);
    const picker = screen.getByRole("button", { name: "Select version" });
    // No separate status tag (owner, 07-Dec-2026): the trigger reads "v3 · Draft".
    expect(picker).toHaveTextContent("v3 · Draft");
    fireEvent.click(picker);
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options[0]).toContain("v3 · Draft");
    expect(options[1]).toContain("v2 · Approval Pending");
    expect(options[2]).toContain("v1 · Approved");
    fireEvent.click(screen.getAllByRole("option")[2]);
    expect(props.onVersionSelect).toHaveBeenCalledWith(1);
  });

  test("discharged status label", () => {
    renderV2(<DischargeHeaderSlotV2 {...slotProps({ isDischarged: true })} />);
    expect(screen.getByRole("button", { name: "Select version" })).toHaveTextContent("v3 · Discharged");
  });

  test("primary CTA calls the host handler and is disabled while submitting", () => {
    const onClick = jest.fn();
    const { rerender } = renderV2(
      <DischargeHeaderSlotV2 {...slotProps({ primaryAction: { label: "Send for Approval", onClick } })} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send for Approval" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <DischargeHeaderSlotV2
        {...slotProps({ primaryAction: { label: "Send for Approval", onClick }, primaryLoading: true })}
      />,
    );
    expect(screen.getByRole("button", { name: /Send for Approval/ })).toBeDisabled();
  });

  test("More actions lists every legacy item, destructive last", () => {
    const revoke = jest.fn();
    renderV2(
      <DischargeHeaderSlotV2
        {...slotProps({
          moreActions: [
            { key: "revoke-ds", label: "Revoke Approval", onClick: revoke },
            { key: "create-draft-revision", label: "Create New Version", onClick: jest.fn() },
          ],
        })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Create New Version", "Revoke Approval"]);
    fireEvent.click(items[1]);
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  test("Write Notes Written view: only the leading switch, no slot", () => {
    renderV2(
      <DischargeHeaderSlotV2
        {...slotProps({ leading: <span>view switch</span>, showSlot: false, primaryAction: { label: "Send for Approval", onClick: jest.fn() } })}
      />,
    );
    expect(screen.getByText("view switch")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Select version" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send for Approval" })).not.toBeInTheDocument();
  });
});

/* ---- Record-locked notice and content wrapper -------------------------------------------- */

describe("RecordLockedNoticeV2 and WorkspaceContentV2", () => {
  test("notice shows the re-punctuated legacy copy", () => {
    renderV2(<RecordLockedNoticeV2 recordLabel="OT notes" discharged />);
    expect(screen.getByText("Patient discharged: OT notes is view & print only")).toBeInTheDocument();
  });

  test("content wrapper marks the tab and renders the surface", () => {
    const { container } = renderV2(
      <WorkspaceContentV2 activeItemId="progress">
        <p>surface</p>
      </WorkspaceContentV2>,
    );
    expect(container.querySelector('[data-ipd-v2-workspace="progress"]')).toHaveTextContent("surface");
  });
});
