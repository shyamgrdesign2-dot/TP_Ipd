import React, { useCallback, useState } from "react";
import { Navigate } from "react-router-dom";
import { Table, message } from "antd";
import SearchInput from "../inPatients/components/SearchInput";
import IpdActiveFilterBar from "../presentation/IpdActiveFilterBar";
import filterStyles from "../presentation/IpdFilters.module.scss";
import { saveAs } from "file-saver";
import dayjs from "dayjs";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { Button as TpButton, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import IpdEmptyState from "../presentation/IpdEmptyState";
import tableStyles from "../presentation/IpdAuxiliaryTables.module.scss";
import DateRangeFilter from "../components/DateRangeFilter";
import { useDebounce } from "../inPatients/hooks/useDebounce";
import { useResearchDashboardList } from "./hooks/useResearchDashboardList";
import ResearchDashboardDetailDrawer from "./ResearchDashboardDetailDrawer";
import ApiResearchDashboard from "../../../api/services/ipd/ApiResearchDashboard";
import { getTokenData } from "../../../utils/utils";
import { GB_ZYDUS_USER } from "../../../utils/constants";
import { env } from "../../../EnvironmentConfig";

const PAGE_SIZE = 10;

const escapeCsvField = (value) => {
  const str = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const rowsToCsv = (rows = []) => {
  const headers = ["Research Name", "Marked On", "Age", "Gender", "Clinical Data"];
  const lines = [headers.map(escapeCsvField).join(",")];
  rows.forEach((row) => {
    lines.push(
      [
        row?.researchName,
        row?.markedAt ? dayjs(row.markedAt).format("DD MMM YYYY, hh:mm A") : "",
        row?.patient?.age,
        row?.patient?.gender,
        JSON.stringify(row?.clinicalSnapshot || {}),
      ]
        .map(escapeCsvField)
        .join(",")
    );
  });
  return lines.join("\n");
};

const ResearchDashboard = () => {
  const isZydusUserAccessableFromGB = useFeatureIsOn(GB_ZYDUS_USER);
  const isZydusHospital =
    getTokenData()?.hospital_business_id == env.zydus_business_id;
  const izZydusUser = isZydusHospital && isZydusUserAccessableFromGB;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [researchNameFilter, setResearchNameFilter] = useState("");
  const [dateRange, setDateRange] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedRecordId, setSelectedRecordId] = useState(null);

  const debouncedResearchName = useDebounce(researchNameFilter, 400);

  const { rows, pagination, loading } = useResearchDashboardList({
    page,
    limit,
    researchName: debouncedResearchName,
    startDate: dateRange?.startDate,
    endDate: dateRange?.endDate,
  });

  const onRangeChange = useCallback((dates) => {
    if (!dates) {
      setDateRange(null);
      return;
    }
    const [start, end] = dates;
    setDateRange({
      startDate: start.format("YYYY-MM-DD"),
      endDate: end.format("YYYY-MM-DD"),
    });
    setPage(1);
  }, []);

  const handlePickerModal = useCallback(() => {
    setPickerModal((prev) => !prev);
  }, []);

  const handleDateCancel = useCallback(() => {
    setDateRange(null);
    setPickerModal(false);
    setPage(1);
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await ApiResearchDashboard.exportResearchData({
        page,
        limit,
        researchName: debouncedResearchName,
        startDate: dateRange?.startDate,
        endDate: dateRange?.endDate,
      });
      const csv = rowsToCsv(data?.rows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      saveAs(blob, `research-export-${dayjs().format("YYYYMMDD-HHmmss")}.csv`);
    } catch (error) {
      message.warning(error?.response?.data?.message || error?.message || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  if (!izZydusUser) {
    return <Navigate to="/ipd/inPatients" replace />;
  }

  const columns = [
    {
      title: "Research Name",
      dataIndex: "researchName",
      key: "researchName",
    },
    {
      title: "Date & Time",
      dataIndex: "markedAt",
      key: "markedAt",
      render: (markedAt) =>
        markedAt ? dayjs(markedAt).format("DD MMM YYYY, hh:mm A") : "-",
    },
    {
      title: "Action",
      key: "action",
      render: (_, row) => (
        <TpButton type="button" variant="ghost" theme="neutral" size="sm" square
          aria-label="View research details" title="View research details" icon={<TPIcon name="eye" size={18} />}
          onClick={() => setSelectedRecordId(row._id)} />
      ),
    },
  ];

  return (
    <div data-ipd-research-list className={`p-4 ${tableStyles.scope}`}>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h4 className="mb-0">Research Dashboard</h4>
        <button className="btn btn-outline-primary" onClick={handleExport} disabled={exporting}>
          {exporting ? "Exporting..." : "Export"}
        </button>
      </div>
      <div className="d-flex align-items-center flex-wrap gap-3 mb-3">
        <div className={filterStyles.search}>
        <SearchInput
          value={researchNameFilter}
          onChange={(value) => {
            setResearchNameFilter(value);
            setPage(1);
          }}
          placeholder="Search by Research Name"
          onClear={() => { setResearchNameFilter(""); setPage(1); }}
        />
        </div>
        <DateRangeFilter
          dateRange={dateRange}
          isOpen={pickerModal}
          onRangeChange={onRangeChange}
          onToggleModal={handlePickerModal}
          onCancel={handleDateCancel}
          placeholder="Filter by Date"
        />
      </div>
      <IpdActiveFilterBar
        items={[
          ...(researchNameFilter.trim() ? [{ id: "search", label: "Research name", value: researchNameFilter, onRemove: () => { setResearchNameFilter(""); setPage(1); } }] : []),
          ...(dateRange ? [{ id: "date", label: "Date", value: `${dayjs(dateRange.startDate).format("DD MMM YYYY")} to ${dayjs(dateRange.endDate).format("DD MMM YYYY")}`, onRemove: handleDateCancel }] : []),
        ]}
        onClearAll={() => { setResearchNameFilter(""); handleDateCancel(); setPage(1); }}
      />
      <Table
        rowKey="_id"
        columns={columns}
        dataSource={rows}
        loading={loading}
        locale={{ emptyText: loading ? " " : <IpdEmptyState title="No research records found" /> }}
        pagination={{
          current: pagination.page || page,
          pageSize: pagination.limit || limit,
          total: pagination.total || 0,
          onChange: (nextPage, nextLimit) => {
            setPage(nextPage);
            setLimit(nextLimit);
          },
        }}
      />
      <ResearchDashboardDetailDrawer
        open={!!selectedRecordId}
        id={selectedRecordId}
        onClose={() => setSelectedRecordId(null)}
      />
    </div>
  );
};

export default ResearchDashboard;
