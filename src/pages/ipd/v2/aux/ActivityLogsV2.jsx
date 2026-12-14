/**
 * ActivityLogsV2: the Activity Logs workspace tab, v2.
 * Rendered by patientDetails.jsx renderContentV2 case "activityLogs".
 * Props contract: logs (array; the host passes activityLogs?.data || []).
 *
 * Behaviour: useActivityLogsController (shared with the legacy ActivityLogs.jsx, moved verbatim):
 * the same search term, the same status / user / info filter and the same IST date / time split.
 * Presentation (owner, 07-Dec-2026: Tesseract list page): a compact filter toolbar (search left,
 * DS input height, max 352px, a result count right), then the DS DataTable in one 12-radius frame:
 * compact rows, tinted one-line header pinned while the body scrolls inside the card, # narrow,
 * Date & Time as date over time (secondary), User as the name, Info wrapping every line.
 * Columns keep the legacy order: #, Status, Date & Time, Info, User. Display only: the controller's "DD-MM-YYYY" / "hh:mm A" strings are
 * shown as "04 Dec'26" and "2:05 PM" (SPEC.md 8); unparseable server values are shown as they came.
 * Empty copy is the legacy "No activity logs available.".
 */
import React from "react";
import { DataCell, DataTable, InputBox, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import useActivityLogsController from "../../patientDetails/components/useActivityLogsController";
import { EMPTY_VALUE, ScopeRoot, cleanCopy, formatDateShort } from "../kit";
import { AUX_ICONS } from "./auxIcons";
import styles from "./ActivityLogsV2.module.css";

const DATE_RE = /^(\d{2})-(\d{2})-(\d{4})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i;

/** "DD-MM-YYYY" to "04 Dec'26"; anything else (including "-") unchanged. Display only. */
export function displayLogDate(date) {
  const m = DATE_RE.exec(String(date || "").trim());
  if (!m) return date || EMPTY_VALUE;
  return formatDateShort(new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
}

/** "02:05 PM" to "2:05 PM"; anything else unchanged. Display only. */
export function displayLogTime(time) {
  const m = TIME_RE.exec(String(time || "").trim());
  if (!m) return time || "";
  return `${Number(m[1])}:${m[2]} ${m[3].toUpperCase()}`;
}

export default function ActivityLogsV2({ logs }) {
  const { searchTerm, setSearchTerm, filteredLogs, formatDateTime } = useActivityLogsController({ logs });
  const count = filteredLogs.length;

  const columns = [
    { id: "index", header: "#", width: 48, minWidth: 48, cell: (_, index) => <span className={styles.index}>{index + 1}</span> },
    {
      id: "status",
      header: "Status",
      minWidth: 160,
      cell: (log) => <DataCell primary={cleanCopy(log?.status) || EMPTY_VALUE} />,
    },
    {
      id: "datetime",
      header: "Date & Time",
      minWidth: 128,
      cell: (log) => {
        const { date, time } = formatDateTime(log?.datetime);
        return <DataCell primary={displayLogDate(date)} secondary={displayLogTime(time) || undefined} />;
      },
    },
    {
      id: "info",
      header: "Info",
      minWidth: 280,
      cell: (log) => {
        const lines = log?.info || [];
        if (!lines.length) return null;
        return (
          <span className={styles.infoCell}>
            {lines.map((line, infoIndex) => (
              <span key={infoIndex} className={styles.infoLine}>
                {cleanCopy(line)}
              </span>
            ))}
          </span>
        );
      },
    },
    {
      id: "user",
      header: "User",
      minWidth: 160,
      cell: (log) => <DataCell primary={cleanCopy(log?.doctor?.name) || EMPTY_VALUE} />,
    },
  ];

  return (
    <ScopeRoot surface="activity-logs-preview" className={styles.root}>
      <div className={styles.toolbar} role="search">
        <div className={styles.search}>
          <InputBox
            size="md"
            surface="muted"
            fullWidth
            clearable
            leftIcon={<TPLibraryIcon name={AUX_ICONS.search} variant="linear" size={18} />}
            placeholder="Search by status, info or user"
            aria-label="Search by status, info or user"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <span className={styles.count} aria-live="polite">
          {`${count} ${count === 1 ? "entry" : "entries"}`}
        </span>
      </div>
      <div className={styles.frame}>
        <DataTable
          className={styles.table}
          aria-label="Activity logs"
          columns={columns}
          data={filteredLogs}
          rowKey={(log, index) => log?._id || index}
          rowHeight="sm"
          stickyHeader
          maxHeight="calc(100dvh - 248px)"
          hoverable
          emptyState="No activity logs available."
        />
      </div>
    </ScopeRoot>
  );
}
