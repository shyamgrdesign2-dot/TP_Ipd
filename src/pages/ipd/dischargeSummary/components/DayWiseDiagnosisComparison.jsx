import React from "react";
import { Table } from "antd";
import { getRows } from "./dayWiseDiagnosisHelpers";

const DayWiseDiagnosisComparison = ({ data }) => {
  const rows = getRows(data);
  if (!rows.length) return null;

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>
        Day-wise Diagnosis Comparison
      </div>
      <Table
        size="small"
        pagination={false}
        dataSource={rows}
        columns={[
          { title: "Date", dataIndex: "date", key: "date", width: 150 },
          {
            title: "Day-wise Diagnosis",
            dataIndex: "dayWiseDiagnosis",
            key: "dayWiseDiagnosis",
          },
          {
            title: "Discharge Report Diagnosis",
            dataIndex: "dischargeDiagnosis",
            key: "dischargeDiagnosis",
          },
        ]}
      />
    </div>
  );
};

export default DayWiseDiagnosisComparison;
