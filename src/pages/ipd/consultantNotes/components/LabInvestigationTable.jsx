import React from "react";
import CustomTable from "./CustomTable";
import {
  recurringFrequency,
  toLabInvestigationRow,
} from "./labInvestigationHelpers";

const RecurringSummary = ({ details }) => {
  if (!details) {
    return (
      <div className="cnp-lab-recurring-false">
        <strong>false</strong>
      </div>
    );
  }

  const frequency = recurringFrequency(details);

  return (
    <div className="cnp-lab-recurring-summary">
      <div className="cnp-lab-recurring-badge">Recurring</div>
      {frequency && (
        <div className="cnp-lab-recurring-line">
          <span>Every</span>
          <strong>{frequency}</strong>
        </div>
      )}
      {details.duration && (
        <div className="cnp-lab-recurring-line">
          <span>Till</span>
          <strong>{details.duration}</strong>
        </div>
      )}
    </div>
  );
};

const LabInvestigationTable = ({ data = [] }) => {
  if (!data || data.length === 0) return null;

  const columns = [
    {
      title: "Name",
      dataIndex: "investigation",
      minWidth: "240px",
      flex: "1.7 1 240px",
    },
    {
      title: "Recurring",
      dataIndex: "recurring",
      minWidth: "220px",
      flex: "1.1 1 220px",
    },
    {
      title: "Notes",
      dataIndex: "notes",
      minWidth: "200px",
      flex: "1 1 200px",
    },
  ];

  // Transform data to match the expected format
  const transformedData = data.map((item, index) => {
    const { recurringDetails, ...row } = toLabInvestigationRow(item, index);

    return {
      ...row,
      recurring: <RecurringSummary details={recurringDetails} />,
    };
  });

  return <CustomTable columns={columns} data={transformedData} />;
};

export default LabInvestigationTable;
