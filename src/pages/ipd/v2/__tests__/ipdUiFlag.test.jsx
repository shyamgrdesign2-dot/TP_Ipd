/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
import React from "react";
import { act, screen } from "@testing-library/react";
import {
  IpdUiSwitch,
  readIpdUiQuery,
  resolveIpdUiV2,
  setIpdUiMode,
  useIpdUiV2,
  IPD_UI_STORAGE_KEY,
} from "../kit";
import { persistIpdUiQuery } from "../kit/useIpdUiV2";
import { renderV2 } from "./testUtils";

function Probe() {
  return <span data-testid="mode">{useIpdUiV2() ? "v2" : "legacy"}</span>;
}

afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

test("resolution order: override beats GrowthBook, default legacy", () => {
  expect(resolveIpdUiV2(null, false)).toBe(false);
  expect(resolveIpdUiV2(null, true)).toBe(true);
  expect(resolveIpdUiV2("v2", false)).toBe(true);
  expect(resolveIpdUiV2("legacy", true)).toBe(false);
});

test("query parser accepts only v2 and legacy", () => {
  expect(readIpdUiQuery("?ipdUi=v2")).toBe("v2");
  expect(readIpdUiQuery("?ipdUi=LEGACY")).toBe("legacy");
  expect(readIpdUiQuery("?ipdUi=other")).toBeNull();
  expect(readIpdUiQuery("")).toBeNull();
});

test("defaults to legacy when nothing is set and the feature is off", () => {
  renderV2(<Probe />);
  expect(screen.getByTestId("mode").textContent).toBe("legacy");
});

test("GrowthBook feature turns v2 on when there is no local override", () => {
  renderV2(<Probe />, { features: { "ipd-tesseract-ui": true } });
  expect(screen.getByTestId("mode").textContent).toBe("v2");
});

test("localStorage legacy beats the GrowthBook feature", () => {
  renderV2(<Probe />, { features: { "ipd-tesseract-ui": true }, ipdUi: "legacy" });
  expect(screen.getByTestId("mode").textContent).toBe("legacy");
});

test("setIpdUiMode re-renders consumers", () => {
  renderV2(<Probe />);
  expect(screen.getByTestId("mode").textContent).toBe("legacy");
  act(() => setIpdUiMode("v2"));
  expect(screen.getByTestId("mode").textContent).toBe("v2");
  expect(window.localStorage.getItem(IPD_UI_STORAGE_KEY)).toBe("v2");
  act(() => setIpdUiMode(null));
  expect(screen.getByTestId("mode").textContent).toBe("legacy");
});

test("?ipdUi= in the URL wins and persists", () => {
  window.history.replaceState(null, "", "/ipd/patient-details?ipdUi=v2");
  renderV2(<Probe />);
  expect(screen.getByTestId("mode").textContent).toBe("v2");
  expect(window.localStorage.getItem(IPD_UI_STORAGE_KEY)).toBe("v2");
  expect(persistIpdUiQuery("?ipdUi=legacy")).toBe("legacy");
  expect(window.localStorage.getItem(IPD_UI_STORAGE_KEY)).toBe("legacy");
});

test("IpdUiSwitch renders the legacy element by default and v2 when on", async () => {
  const { unmount } = renderV2(<IpdUiSwitch legacy={<p>legacy screen</p>} v2={<p>v2 screen</p>} />);
  expect(screen.getByText("legacy screen")).toBeInTheDocument();
  unmount();
  renderV2(<IpdUiSwitch legacy={<p>legacy screen</p>} v2={<p>v2 screen</p>} />, { ipdUi: "v2" });
  expect(await screen.findByText("v2 screen")).toBeInTheDocument();
});
