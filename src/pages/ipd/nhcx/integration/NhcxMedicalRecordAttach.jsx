/**
 * Dropdown to pick an IPD medical record and attach it to an NHCX upload field.
 */

import React, { useState } from "react";
import { Button, Select, message } from "antd";
import { fileFromMedicalRecordUrl } from "./nhcxMedicalRecords";

export const MEDICAL_RECORD_PLACEHOLDER = "Select from medical records";

export default function NhcxMedicalRecordAttach({
  records = [],
  loading = false,
  disabled = false,
  onPick,
}) {
  const [value, setValue] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const options = (records || []).map((row) => ({
    value: row.id,
    label: row.label || row.name,
    record: row,
  }));

  const handleChange = async (id) => {
    if (!id) {
      setValue(undefined);
      return;
    }
    const row = (records || []).find((item) => item.id === id);
    if (!row?.url || typeof onPick !== "function") {
      setValue(undefined);
      return;
    }
    setBusy(true);
    try {
      const file = await fileFromMedicalRecordUrl(row.url, row.name);
      await onPick(file);
      setValue(undefined);
    } catch (err) {
      message.error(err?.message || "Could not attach medical record");
      setValue(undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Select
      showSearch
      allowClear
      optionFilterProp="label"
      optionLabelProp="label"
      style={{ width: "100%", maxWidth: 480 }}
      placeholder={MEDICAL_RECORD_PLACEHOLDER}
      value={value}
      loading={loading || busy}
      disabled={disabled || busy}
      options={options}
      notFoundContent={loading ? "Loading medical records…" : "No medical records found"}
      optionRender={(option) => {
        const record = option.data?.record || {};
        return (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
              {option.data?.label || record.name}
            </span>
            {record.url ? (
              <Button
                type="link"
                size="small"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  window.open(record.url, "_blank", "noopener,noreferrer");
                }}
              >
                View
              </Button>
            ) : null}
          </div>
        );
      }}
      onChange={handleChange}
    />
  );
}
