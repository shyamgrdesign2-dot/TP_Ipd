/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * Test utilities for v2 surfaces. Not a test file (Jest only runs *.test.* files and files under
 * __tests__ whose name it matches; this file exports helpers and contains no tests).
 *
 *   import { renderV2, makeStore, installMatchMedia } from "../../__tests__/testUtils";
 *
 *   renderV2(<ProgressNotesPreviewV2 {...props} />, {
 *     route: "/ipd/patient-details",        // MemoryRouter entry
 *     state: { patientDetails },            // location.state (legacy screens read it)
 *     preloadedState: { progressNotes: {...} },   // redux state slices (plain objects)
 *     features: { "ipd-enable-presco": true },    // GrowthBook features that are ON
 *     ipdUi: "v2",                           // localStorage "ipd-ui" for the test
 *   });
 *
 * Remote shared_ui components (createRemoteComponent) cannot load under Jest. Mock the module at
 * the top of the test file (jest.mock is hoisted, so the factory must require this file):
 *
 *   jest.mock("../../../../shared/remoteComponents", () =>
 *     require("../../__tests__/testUtils").remoteComponentsMock());
 *
 * (adjust the relative paths to your test file). Each remote component renders a
 * <div data-remote="<Name>"> with its `initialValue` / `value` as JSON text, so a test can assert
 * the content reached the bridge.
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { GrowthBook, GrowthBookProvider } from "@growthbook/growthbook-react";

/** A redux store whose state is `preloadedState`; each top-level key becomes a static slice. */
export function makeStore(preloadedState = {}, reducers = {}) {
  const reducer = {};
  Object.keys(preloadedState).forEach((key) => {
    reducer[key] = (state = preloadedState[key]) => state;
  });
  Object.assign(reducer, reducers);
  if (!Object.keys(reducer).length) reducer.__empty = (state = {}) => state;
  return configureStore({
    reducer,
    preloadedState,
    middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }),
  });
}

/** A GrowthBook instance with the given feature keys forced on (all others off). */
export function makeGrowthBook(features = {}) {
  const gb = new GrowthBook({ enableDevMode: false });
  const defs = {};
  Object.keys(features).forEach((key) => {
    defs[key] = { defaultValue: Boolean(features[key]) };
  });
  gb.setFeatures(defs);
  return gb;
}

/** window.matchMedia stub (Tesseract components and the kit read it). `matches` may be a (query) => boolean. */
export function installMatchMedia(matches = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query) => ({
      matches: typeof matches === "function" ? !!matches(query) : matches,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    }),
  });
}

/** ResizeObserver stub for jsdom. */
export function installResizeObserver() {
  if (typeof window.ResizeObserver === "function") return;
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

export function AllProviders({ children, route = "/ipd/patient-details", state, store, growthbook }) {
  return (
    <GrowthBookProvider growthbook={growthbook}>
      <Provider store={store}>
        <MemoryRouter initialEntries={[{ pathname: route.split("?")[0], search: route.includes("?") ? `?${route.split("?")[1]}` : "", state }]}>
          {children}
        </MemoryRouter>
      </Provider>
    </GrowthBookProvider>
  );
}

/**
 * Renders `ui` with GrowthBook, redux and a MemoryRouter. Returns RTL's result plus
 * { store, growthbook }.
 */
export function renderV2(
  ui,
  { route, state, preloadedState, reducers, store, features, ipdUi, mediaMatches = false, ...options } = {},
) {
  installMatchMedia(mediaMatches);
  installResizeObserver();
  try {
    if (ipdUi) window.localStorage.setItem("ipd-ui", ipdUi);
    else window.localStorage.removeItem("ipd-ui");
  } catch {
    /* ignore */
  }
  const theStore = store || makeStore(preloadedState, reducers);
  const growthbook = makeGrowthBook(features);
  const view = render(ui, {
    wrapper: ({ children }) => (
      <AllProviders route={route} state={state} store={theStore} growthbook={growthbook}>
        {children}
      </AllProviders>
    ),
    ...options,
  });
  return { ...view, store: theStore, growthbook };
}

/** Factory for jest.mock of src/shared/remoteComponents (see the header). */
export function remoteComponentsMock() {
  const ReactLib = require("react");
  const make = (name) =>
    function RemoteStub(props) {
      const content = props.initialValue ?? props.value;
      return ReactLib.createElement(
        "div",
        { "data-remote": name },
        content == null ? null : typeof content === "string" ? content : JSON.stringify(content),
      );
    };
  const RemoteComponents = new Proxy({}, { get: (_, name) => make(String(name)) });
  return {
    __esModule: true,
    RemoteComponents,
    createRemoteComponent: (name) => make(name),
    withRemoteComponent: (Comp) => Comp,
    default: RemoteComponents,
  };
}

/* Jest matches every file under __tests__, so this module is also run as a suite. These checks
   register ONLY when Jest runs this file itself (never in a test file that imports it). */
const ownPath = typeof expect !== "undefined" && expect.getState ? String(expect.getState().testPath || "") : "";
if (/__tests__[\\/]testUtils\.js$/.test(ownPath)) {
  describe("v2 testUtils", () => {
    test("makeGrowthBook turns only the given features on", () => {
      const gb = makeGrowthBook({ "ipd-tesseract-ui": true });
      expect(gb.isOn("ipd-tesseract-ui")).toBe(true);
      expect(gb.isOn("something-else")).toBe(false);
    });

    test("makeStore exposes preloaded slices", () => {
      const store = makeStore({ ipd: { a: 1 } });
      expect(store.getState().ipd).toEqual({ a: 1 });
    });

    test("remoteComponentsMock renders a tagged stub", () => {
      const mod = remoteComponentsMock();
      const Rich = mod.createRemoteComponent("RichTextEditor");
      render(<Rich initialValue="hello" />);
      expect(screen.getByText("hello")).toHaveAttribute("data-remote", "RichTextEditor");
    });
  });
}
