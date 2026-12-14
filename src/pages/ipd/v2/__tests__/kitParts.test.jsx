/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
import React, { useState } from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import {
  ActionGroup,
  CheckboxBox,
  ClinicalTableFrame,
  DayGroup,
  Field,
  FieldGrid,
  InlineFacts,
  MetaLine,
  PreviewCard,
  PreviewSection,
  ScopeRoot,
  SectionCardForm,
  FormSection,
  TextField,
  ValueGrid,
  ValueItem,
  V2_ICONS,
  YesNoField,
  cleanCopy,
  focusFirstError,
  formatDateTime12,
  formatPatient,
  formatTime12,
  nextField,
  sectionIcon,
} from "../kit";
import { renderV2 } from "./testUtils";

describe("format helpers", () => {
  test("12-hour time, date and patient label", () => {
    const d = new Date(2026, 11, 4, 14, 5);
    expect(formatTime12(d)).toBe("2:05 PM");
    expect(formatTime12(new Date(2026, 0, 1, 0, 30))).toBe("12:30 AM");
    expect(formatDateTime12(d)).toBe("04-Dec-2026, 2:05 PM");
    expect(formatTime12(null)).toBe("-");
    expect(formatPatient({ name: "Asha Rao", gender: "Female", age: 18 })).toBe("Asha Rao (F, 18Y)");
    expect(formatPatient({ name: "Asha Rao" })).toBe("Asha Rao");
  });

  test("cleanCopy removes em dashes", () => {
    expect(cleanCopy("Patient discharged — summary is view only")).toBe("Patient discharged, summary is view only");
    expect(cleanCopy("a—b")).toBe("a-b");
  });

  test("sectionIcon follows the legacy rule order", () => {
    expect(sectionIcon("Vitals")).toBe("heart-rate");
    expect(sectionIcon("Physical Examination")).toBe("stethoscope");
    expect(sectionIcon("Chief Complaint")).toBe("medical:virus");
    expect(sectionIcon("Basic Info")).toBe("personalcard");
    // Never the library "user" glyph (an org chart).
    expect(Object.values(V2_ICONS)).not.toContain("user");
    expect(sectionIcon("Something new")).toBe(V2_ICONS.document);
  });
});

describe("preview vocabulary", () => {
  test("PreviewCard renders title, meta, sections and labelled actions", () => {
    const onPrint = jest.fn();
    renderV2(
      <ScopeRoot surface="test">
        <PreviewCard
          icon={V2_ICONS.progress}
          title="Progress Note"
          meta={<MetaLine author="Dr. Rao" role="Physician" time="2:05 PM" />}
          actions={[
            { id: "edit", label: "Edit", icon: V2_ICONS.edit, onClick: () => {}, primary: true },
            { id: "print", label: "Print", icon: V2_ICONS.print, onClick: onPrint },
            { id: "hidden", label: "Hidden", icon: V2_ICONS.download, hidden: true },
          ]}
        >
          <PreviewSection title="Vitals" icon={sectionIcon("Vitals")}>
            <InlineFacts items={[{ label: "BP", value: "120/80", unit: "mmHg" }, { label: "Pulse", value: "" }]} />
          </PreviewSection>
          <ValueGrid columns={3}>
            <ValueItem label="Diagnosis" value="Fever" />
            <ValueItem label="Remarks" value="" />
          </ValueGrid>
        </PreviewCard>
      </ScopeRoot>,
    );
    expect(document.querySelector('[data-ipd-v2="test"]')).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Progress Note" })).toBeInTheDocument();
    expect(screen.getByText("Dr. Rao")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Vitals" })).toBeInTheDocument();
    expect(screen.getByText("BP:")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Print" })[0]);
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Hidden" })).not.toBeInTheDocument();
    // empty values read "-"
    expect(screen.getAllByText("-").length).toBeGreaterThanOrEqual(2);
  });

  test("ActionGroup kebab lists the secondary actions with destructive last", () => {
    const onDelete = jest.fn();
    renderV2(
      <ScopeRoot surface="test">
        <ActionGroup
          collapse="always"
          actions={[
            { id: "edit", label: "Edit", icon: V2_ICONS.edit, onClick: () => {} },
            { id: "print", label: "Print", icon: V2_ICONS.print, onClick: () => {} },
            { id: "delete", label: "Delete", icon: V2_ICONS.delete, onClick: onDelete, danger: true },
          ]}
        />
      </ScopeRoot>,
    );
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const menu = screen.getByRole("menu");
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Print", "Delete"]);
    fireEvent.click(items[1]);
    expect(onDelete).toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  test("DayGroup shows a pluralised count", () => {
    renderV2(
      <ScopeRoot surface="test">
        <DayGroup title="04 Dec'26" count={3} noun={["note", "notes"]}>
          <p>child</p>
        </DayGroup>
      </ScopeRoot>,
    );
    expect(screen.getByRole("heading", { name: "04 Dec'26" })).toBeInTheDocument();
    expect(screen.getByText("3 notes")).toBeInTheDocument();
  });

  test("ClinicalTableFrame renders headers, serial numbers and dashes", () => {
    renderV2(
      <ClinicalTableFrame
        serial
        caption="Medications"
        columns={[{ key: "name", title: "Medicine" }, { key: "dose", title: "Dose" }]}
        rows={[{ name: "Paracetamol", dose: "" }]}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "S.No" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Paracetamol" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "-" })).toBeInTheDocument();
  });
});

describe("form kit", () => {
  test("Field wires the error message and focusFirstError finds it", () => {
    renderV2(
      <ScopeRoot surface="form-test">
        <FieldGrid columns={2}>
          <Field label="Custom" error="Required">
            <input aria-label="custom-input" />
          </Field>
        </FieldGrid>
      </ScopeRoot>,
    );
    const input = screen.getByLabelText("custom-input");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(focusFirstError(document)).toBe(input);
  });

  test("TextField reports the value, CheckboxBox and YesNoField toggle", () => {
    function Harness() {
      const [text, setText] = useState("");
      const [flag, setFlag] = useState(false);
      const [yes, setYes] = useState(null);
      return (
        <ScopeRoot surface="form-test">
          <SectionCardForm>
            <FormSection title="Basic Info" icon={sectionIcon("Basic Info")} columns={2}>
              <TextField label="Name" value={text} onChange={setText} />
              <CheckboxBox label="Isolation required" checked={flag} onChange={setFlag} />
              <YesNoField label="MLC case" value={yes} onChange={setYes} />
            </FormSection>
          </SectionCardForm>
          <output data-testid="state">{JSON.stringify({ text, flag, yes })}</output>
        </ScopeRoot>
      );
    }
    renderV2(<Harness />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Asha" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("radio", { name: "Yes" }));
    expect(JSON.parse(screen.getByTestId("state").textContent)).toEqual({ text: "Asha", flag: true, yes: true });
  });

  test("nextField skips buttons and lands on the next input", () => {
    renderV2(
      <ScopeRoot surface="form-test">
        <form>
          <div data-kit="text-field">
            <input aria-label="first" />
          </div>
          <button type="button">Not a field</button>
          <div data-kit="text-field">
            <input aria-label="second" />
          </div>
        </form>
      </ScopeRoot>,
    );
    const first = screen.getByLabelText("first");
    const second = screen.getByLabelText("second");
    // jsdom has no layout: give both inputs a client rect so they count as reachable
    [first, second].forEach((el) => {
      el.getClientRects = () => [{ width: 10, height: 10 }];
    });
    expect(nextField(first)).toBe(second);
  });
});

describe("DayGroup fold (owner, 14-Dec-2026)", () => {
  const { fireEvent: fire, render: r, screen: sc } = require("@testing-library/react");
  const DayGroupKit = require("../kit/DayGroup").default;
  test("a collapsible day starts folded when asked and the chevron toggles it", () => {
    r(
      <DayGroupKit title="03 Dec'26" count={1} noun={["note", "notes"]} timeline collapsible defaultCollapsed>
        <p>record body</p>
      </DayGroupKit>
    );
    expect(sc.getByText("record body")).not.toBeVisible();
    fire.click(sc.getByRole("button", { name: "Show this day's records" }));
    expect(sc.getByText("record body")).toBeVisible();
    expect(sc.getByRole("button", { name: "Hide this day's records" })).toHaveAttribute("aria-expanded", "true");
  });
});
