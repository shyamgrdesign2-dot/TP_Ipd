/**
 * useActivityLogsController: behaviour of the IPD Activity Logs tab, shared by the legacy view
 * (ActivityLogs.jsx) and the v2 view (v2/aux/ActivityLogsV2.jsx).
 * Moved VERBATIM from ActivityLogs.jsx lines 6-38 (git HEAD 69d3d75dc): search term, the
 * status / user / info filter and the UTC "DD-MM-YYYY hh:mm A" to IST date and time split.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useMemo, useState } from "react";
import moment from "moment";

export default function useActivityLogsController({ logs = [] }) {
  const [searchTerm, setSearchTerm] = useState("");

  const safeLogs = Array.isArray(logs) ? logs : [];

  const filteredLogs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return safeLogs;
    return safeLogs.filter((log) => {
      const status = log?.status?.toLowerCase() || "";
      const doctorName = log?.doctor?.name?.toLowerCase() || "";
      const infoText = (log?.info || []).join(" ").toLowerCase();
      return (
        status.includes(term) ||
        doctorName.includes(term) ||
        infoText.includes(term)
      );
    });
  }, [safeLogs, searchTerm]);

  const formatDateTime = (datetime) => {
    if (!datetime) return { date: "-", time: "" };

    const parsed = moment.utc(datetime, "DD-MM-YYYY hh:mm A", true);
    if (!parsed.isValid()) {
      const [date, ...timeParts] = datetime.split(" ");
      return { date, time: timeParts.join(" ") };
    }

    const ist = parsed.utcOffset(330);
    return {
      date: ist.format("DD-MM-YYYY"),
      time: ist.format("hh:mm A"),
    };
  };

  return {
    searchTerm,
    setSearchTerm,
    safeLogs,
    filteredLogs,
    formatDateTime,
  };
}
