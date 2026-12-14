import React from "react";
import "./ActivityLogs.scss";
import useActivityLogsController from "./useActivityLogsController";

const ActivityLogs = ({ logs = [] }) => {
  const { searchTerm, setSearchTerm, filteredLogs, formatDateTime } =
    useActivityLogsController({ logs });

  return (
    <div className="activity-logs-card">
      <div className="activity-logs-card__header">
        <div className="activity-logs-card__search">
          <input
            type="text"
            placeholder="Search by status, info or user"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="activity-logs-table">
        <div className="activity-logs-table__row activity-logs-table__head">
          <div>#</div>
          <div>STATUS</div>
          <div>DATE/TIME</div>
          <div>INFO</div>
          <div>USER</div>
        </div>
        {filteredLogs.length ? (
          filteredLogs.map((log, index) => {
            const { date, time } = formatDateTime(log?.datetime);
            return (
              <div className="activity-logs-table__row" key={log?._id || index}>
                <div className="activity-logs-table__cell activity-logs-table__cell--muted">
                  {index + 1}
                </div>
                <div className="activity-logs-table__cell activity-logs-table__cell--status">
                  {log?.status || "-"}
                </div>
                <div className="activity-logs-table__cell activity-logs-table__cell--date">
                  <div>{date}</div>
                  {time && <div>{time}</div>}
                </div>
                <div className="activity-logs-table__cell activity-logs-table__cell--info">
                  {(log?.info || []).map((line, infoIndex) => (
                    <div key={infoIndex}>{line}</div>
                  ))}
                </div>
                <div className="activity-logs-table__cell activity-logs-table__cell--user">
                  {log?.doctor?.name || "-"}
                </div>
              </div>
            );
          })
        ) : (
          <div className="activity-logs-empty">No activity logs available.</div>
        )}
      </div>
    </div>
  );
};

export default ActivityLogs;
