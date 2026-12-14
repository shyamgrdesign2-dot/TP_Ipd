/**
 * IPD UI flag: which patient-workspace UI renders, LEGACY (production, git HEAD) or V2 (the
 * Tesseract rebuild under src/pages/ipd/v2).
 *
 * Resolution order (first match wins):
 *   1. `?ipdUi=v2` or `?ipdUi=legacy` in the current URL. It is also persisted to localStorage,
 *      so the choice survives navigation (IpdPresentation persists it on every IPD route).
 *   2. localStorage "ipd-ui" === "v2" | "legacy".
 *   3. GrowthBook feature GB_IPD_TESSERACT_UI ("ipd-tesseract-ui").
 *   Default when nothing is set and the feature is off or unknown: legacy.
 *
 * Toggle locally:
 *   - open any IPD route with ?ipdUi=v2 (or ?ipdUi=legacy), or
 *   - run `localStorage.setItem("ipd-ui", "v2")` (or "legacy"), or call setIpdUiMode("v2").
 *   - remove the override with setIpdUiMode(null) to fall back to GrowthBook.
 */
import { useEffect, useSyncExternalStore } from "react";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { GB_IPD_TESSERACT_UI } from "../../../../utils/constants";

export const IPD_UI_STORAGE_KEY = "ipd-ui";
export const IPD_UI_QUERY_PARAM = "ipdUi";
export const IPD_UI_MODES = Object.freeze({ V2: "v2", LEGACY: "legacy" });

const VALID = new Set([IPD_UI_MODES.V2, IPD_UI_MODES.LEGACY]);
const listeners = new Set();

const normalise = (value) => {
  const mode = String(value ?? "").trim().toLowerCase();
  return VALID.has(mode) ? mode : null;
};

/** The ?ipdUi= override in a search string, or null. */
export function readIpdUiQuery(search = typeof window === "undefined" ? "" : window.location.search) {
  try {
    return normalise(new URLSearchParams(search || "").get(IPD_UI_QUERY_PARAM));
  } catch {
    return null;
  }
}

/** The localStorage override, or null. Never throws (private mode, blocked storage). */
export function readIpdUiStorage() {
  try {
    return normalise(window.localStorage.getItem(IPD_UI_STORAGE_KEY));
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

/**
 * Sets (or clears, with null) the local override and re-renders every mounted consumer.
 * @param {"v2"|"legacy"|null} mode
 */
export function setIpdUiMode(mode) {
  const next = normalise(mode);
  try {
    if (next) window.localStorage.setItem(IPD_UI_STORAGE_KEY, next);
    else window.localStorage.removeItem(IPD_UI_STORAGE_KEY);
  } catch {
    /* storage unavailable: the query param and GrowthBook still decide */
  }
  emit();
}

/** Persists a ?ipdUi= override from `search` to localStorage. Returns the mode or null. */
export function persistIpdUiQuery(search) {
  const fromQuery = readIpdUiQuery(search);
  if (fromQuery && fromQuery !== readIpdUiStorage()) setIpdUiMode(fromQuery);
  return fromQuery;
}

function subscribe(listener) {
  listeners.add(listener);
  const onStorage = (event) => {
    if (!event || event.key === null || event.key === IPD_UI_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const snapshot = () => readIpdUiQuery() || readIpdUiStorage();
const serverSnapshot = () => null;

/**
 * Resolves the mode from an override and the GrowthBook value. Pure, for tests.
 * @param {"v2"|"legacy"|null} override
 * @param {boolean} featureOn
 */
export function resolveIpdUiV2(override, featureOn) {
  if (override === IPD_UI_MODES.V2) return true;
  if (override === IPD_UI_MODES.LEGACY) return false;
  return Boolean(featureOn);
}

/**
 * True when the V2 patient workspace should render.
 * Needs a GrowthBookProvider above it (the app root has one).
 * @returns {boolean}
 */
export function useIpdUiV2() {
  const featureOn = useFeatureIsOn(GB_IPD_TESSERACT_UI);
  const override = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  useEffect(() => {
    persistIpdUiQuery();
  }, []);
  return resolveIpdUiV2(override, featureOn);
}

/**
 * Persists ?ipdUi= on every location change. Mounted once by IpdPresentation (all IPD routes).
 * @param {string} search location.search of the current route
 */
export function useIpdUiQueryParam(search) {
  useEffect(() => {
    persistIpdUiQuery(search);
  }, [search]);
}

export default useIpdUiV2;
