import { RECEPTIONIST_DASHBOARD_MODE } from "./constants";

const DASHBOARD_PARAM_VALUE = "dashboard";

const readParamFromUrl = () => {
  try {
    return (
      new URLSearchParams(window.location.search).get("receptionist") ===
      DASHBOARD_PARAM_VALUE
    );
  } catch (e) {
    return false;
  }
};

/**
 * The Kea receptionist dashboard embeds this portal in an iframe and passes
 * `receptionist=dashboard` on the entry URL only. Every in-app navigation after
 * that (NavLink, navigate) drops the query string, so the flag has to be latched
 * once at boot. sessionStorage keeps it scoped to this tab/iframe, so a doctor
 * opening the portal directly on the same origin is unaffected.
 */
export const initReceptionistDashboardMode = () => {
  if (!readParamFromUrl()) return;
  try {
    sessionStorage.setItem(RECEPTIONIST_DASHBOARD_MODE, "1");
  } catch (e) {
    console.log("Unable to persist receptionist dashboard mode", e);
  }
};

export const isReceptionistDashboard = () => {
  try {
    if (sessionStorage.getItem(RECEPTIONIST_DASHBOARD_MODE) === "1") return true;
  } catch (e) {
    // sessionStorage can throw in partitioned/third-party contexts.
  }
  return readParamFromUrl();
};
