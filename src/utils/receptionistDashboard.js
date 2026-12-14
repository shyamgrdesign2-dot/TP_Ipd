import {
  RECEPTIONIST_DASHBOARD_DOCTORS,
  RECEPTIONIST_DASHBOARD_MODE,
} from "./constants";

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
    const doctors = readDoctorsFromUrl();
    if (doctors.length > 0) {
      sessionStorage.setItem(
        RECEPTIONIST_DASHBOARD_DOCTORS,
        JSON.stringify(doctors)
      );
    }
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

const readDoctorsFromUrl = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const ids = params.get("um_id")?.split(",") ?? [];
    const names = params.get("um_name")?.split(",") ?? [];
    return ids
      .map((id, index) => ({
        um_id: parseInt(id, 10),
        um_name: names[index],
      }))
      .filter((doctor) => Number.isInteger(doctor.um_id));
  } catch (e) {
    return [];
  }
};

/**
 * The doctors Kea named on the entry URL, latched for the same reason the mode
 * flag is. Kea's OPD billing iframe sends `um_id`/`um_name`; its IPD iframe does
 * not, so callers must treat an empty list as "Kea did not say" and fall back to
 * the doctor list the API returns for this token.
 */
export const getReceptionistDashboardDoctors = () => {
  try {
    const stored = sessionStorage.getItem(RECEPTIONIST_DASHBOARD_DOCTORS);
    if (stored) return JSON.parse(stored);
  } catch (e) {
    // sessionStorage can throw in partitioned/third-party contexts.
  }
  return readDoctorsFromUrl();
};
