import { Button, Spin } from "antd";
import { Col, Row } from "react-bootstrap";
import RecordCard from "../../medicalRecords/components/recordCard/RecordCard";
import DateRangeFilter from "../components/DateRangeFilter";
import EmptyState from "./EmptyState";
import { IPD } from "../../../utils/locale";
import useScanResultsController from "./useScanResultsController";

const ScanResults = () => {
  const {
    scanResults,
    scanLoading,
    selectedDateRange,
    dateStatus,
    isDatePickerOpen,
    activeScanCategory,
    isGenxIntegratedHospital,
    categoryOptionHandler,
    onDatePickerToggle,
    onDateCancel,
    onDateRangeChange,
  } = useScanResultsController();

  return (
    <div className="scan-results">
      <div className="d-flex justify-content-center flex-column">
        {!isGenxIntegratedHospital && (
          <div
            className="d-flex flex-wrap justify-content-between"
            style={{ padding: "0 24px 24px 24px" }}
          >
            <div className="d-flex" style={{ columnGap: "16px" }}>
              {IPD.SCAN_RESULTS_CATEGORIES.map((item) => (
                <Button
                  type="text"
                  key={item?.id}
                  className={`btnStyle btn px-5-16 fs-14 category-btn ${
                    item?.id === activeScanCategory ? "active-category-btn" : ""
                  }`}
                  onClick={() => categoryOptionHandler(item?.id)}
                >
                  <span
                    className={`btnText category-label ${
                      item?.id === activeScanCategory
                        ? "active-category-label"
                        : ""
                    }`}
                  >
                    {item?.name}
                  </span>
                </Button>
              ))}
            </div>
            <DateRangeFilter
              dateRange={selectedDateRange}
              dateStatus={dateStatus}
              onRangeChange={onDateRangeChange}
              onToggleModal={onDatePickerToggle}
              onCancel={onDateCancel}
              placeholder="Filter by date"
              isOpen={isDatePickerOpen}
              className="date-filter-btn"
              wrapperClassName="scan-results-date-filter-wrapper"
            />
          </div>
        )}

        {/* Loading Spinner */}
        {scanLoading && (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              padding: "40px",
            }}
          >
            <Spin size="large" />
          </div>
        )}

        {/* Scan Results Grid */}
        {!scanLoading && scanResults.length > 0 ? (
          <Row
            xs={1}
            sm={2}
            md={2}
            lg={3}
            className="gy-4 w-100"
            style={{ padding: "0 0 50px 24px" }}
          >
            {scanResults.map((cardData, index) => {
              return (
                <Col key={index} className="gx-4 file-card">
                  <RecordCard
                    cardData={cardData}
                    medicalReportDrawer={() => {}}
                    handleDrawerUploadDoc={() => {}}
                    setFilesData={() => {}}
                    setIsEditDocument={() => {}}
                    setUploadDocDrawer={() => {}}
                    isIpd
                  />
                </Col>
              );
            })}
          </Row>
        ) : (
          <EmptyState label="No Scan Results available" />
        )}
      </div>
    </div>
  );
};

export default ScanResults;
