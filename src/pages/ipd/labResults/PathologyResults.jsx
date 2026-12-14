/* eslint-disable react-hooks/exhaustive-deps */
import { Checkbox, Space, Typography, Popover, Spin } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import DateRangeFilter from "../components/DateRangeFilter";
import { ArrowUpOutlined, ArrowDownOutlined } from "@ant-design/icons";
import ToolbarActions from "../components/ToolbarActions/ToolbarActions";
import SearchInput from "../inPatients/components/SearchInput";
import EmptyState from "./EmptyState";
import ReferenceRangeTooltip from "./ReferenceRangeTooltip";
import usePathologyResultsController from "./usePathologyResultsController";

const { Text } = Typography;

const Pathologyresults = () => {
  const {
    isScrolled,
    pathologyResults,
    selectedTests,
    expandedCategories,
    totalSelectionCount,
    totalItemCount,
    isAllSelected,
    isMainIndeterminate,
    availableDates,
    isLoading,
    selectedDateRange,
    dateStatus,
    isDatePickerOpen,
    localSearchText,
    headerScrollRef,
    rowScrollRefs,
    handleSearchChange,
    handleSearchClear,
    onDatePickerToggle,
    onDateCancel,
    onDateRangeChange,
    handleMainCheckboxChange,
    handleCategoryCheckboxChange,
    handleTestCheckboxChange,
    getValueTrend,
    handleCategoryToggle,
    handleAddToDischarge,
    isCategorySelected,
    isCategoryIndeterminate,
  } = usePathologyResultsController();

  // Helper function to get trend icon for value
  const getValueTrendIcon = (value, refRange) => {
    const trend = getValueTrend(value, refRange);

    if (trend === "above") {
      return <ArrowUpOutlined className="trend-arrow-abnormal" />;
    } else if (trend === "below") {
      return <ArrowDownOutlined className="trend-arrow-abnormal" />;
    }

    return null;
  };

  const renderCategoryHeader = (category) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        cursor: "pointer",
      }}
      onClick={() => handleCategoryToggle(category.key)}
    >
      <Text style={{ fontSize: "16px", fontWeight: 500, color: "#454551" }}>
        {category.category}
      </Text>
      <Space>
        <Checkbox
          checked={isCategorySelected(category.key)}
          indeterminate={isCategoryIndeterminate(category.key)}
          onChange={(e) => {
            e.stopPropagation(); // Prevent category toggle when clicking checkbox
            handleCategoryCheckboxChange(category.key, e.target.checked);
          }}
        />
        {expandedCategories.includes(category.key) ? (
          <i className="icon-right iconrotate90"></i>
        ) : (
          <i className="icon-right iconrotate270"></i>
        )}
      </Space>
    </div>
  );

  return (
    <div>
      <div className="search-filter-bar">
        <SearchInput
          value={localSearchText}
          onChange={handleSearchChange}
          onClear={handleSearchClear}
          placeholder="Search by test name or category"
          className="search-input"
        />

        <DateRangeFilter
          dateRange={selectedDateRange}
          dateStatus={dateStatus}
          onRangeChange={onDateRangeChange}
          onToggleModal={onDatePickerToggle}
          onCancel={onDateCancel}
          placeholder="Filter by date"
          isOpen={isDatePickerOpen}
          className="date-filter-btn"
          wrapperClassName="date-filter-btn-wrapper"
        />
      </div>
      {/* Loading Spinner */}
      {isLoading && (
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
      {pathologyResults.length > 0 && !isLoading ? (
        <div className="lab-results-content">
          {/* Global Table Header */}
          <div className="table-header-container">
            <div
              className={`table-header-fixed ${isScrolled ? "scrolled" : ""}`}
            >
              <div className="header-checkbox">
                <Checkbox
                  checked={isAllSelected}
                  indeterminate={isMainIndeterminate}
                  onChange={(e) => handleMainCheckboxChange(e.target.checked)}
                />
              </div>
              <div className="header-name">
                <Text
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#454551",
                  }}
                >
                  Name
                </Text>
              </div>
            </div>
            <div className="table-header-scrollable" ref={headerScrollRef}>
              {availableDates.map((date) => (
                <div className="header-date" key={date}>
                  <Text
                    style={{
                      fontSize: "12px",
                      fontWeight: 500,
                      color: "#171725",
                    }}
                  >
                    {date}
                  </Text>
                </div>
              ))}
            </div>
          </div>

          {/* Categories and Data */}
          {pathologyResults.map((category) => (
            <div key={category.key} className="category-section">
              {expandedCategories.includes(category.key) ? (
                <div className="expanded-category">
                  <div className="category-header">
                    {renderCategoryHeader(category)}
                  </div>
                  <div className="category-content">
                    {category.tests.map((test) => (
                      <div key={test.key} className="test-row-container">
                        <div
                          className={`test-row-fixed ${
                            isScrolled ? "scrolled" : ""
                          }`}
                        >
                          <div className="test-checkbox">
                            <Checkbox
                              checked={selectedTests.includes(test.key)}
                              onChange={(e) => {
                                handleTestCheckboxChange(
                                  test.key,
                                  category.key,
                                  e.target.checked
                                );
                              }}
                            />
                          </div>
                          <div className="test-name">
                            <Space>
                              <Text
                                style={{
                                  fontSize: "16px",
                                  fontWeight: 500,
                                  color: "#454551",
                                }}
                              >
                                {test.name}
                              </Text>
                              <Popover
                                content={
                                  <ReferenceRangeTooltip
                                    refRange={test.refRange}
                                  />
                                }
                                title={null}
                                trigger="hover"
                                placement="top"
                                overlayClassName="reference-range-popover"
                              >
                                <InfoCircleOutlined
                                  style={{
                                    color: "#A2A2A8",
                                    fontSize: "16px",
                                    cursor: "pointer",
                                  }}
                                />
                              </Popover>
                            </Space>
                          </div>
                        </div>
                        <div
                          className="test-row-scrollable"
                          ref={(el) => {
                            if (el) {
                              rowScrollRefs.current[test.key] = el;
                              // Immediately sync to current scroll position
                              if (headerScrollRef.current) {
                                el.scrollLeft =
                                  headerScrollRef.current.scrollLeft;
                              }
                            } else {
                              delete rowScrollRefs.current[test.key];
                            }
                          }}
                        >
                          {availableDates.map((date) => {
                            const value = test.values[date]?.value;
                            const trendIcon = getValueTrendIcon(
                              value,
                              test.refRange
                            );
                            const trend = getValueTrend(value, test.refRange);

                            return (
                              <div className="test-value" key={date}>
                                <Space>
                                  <Text
                                    className={
                                      trend === "above" || trend === "below"
                                        ? "test-value-abnormal"
                                        : "test-value-normal"
                                    }
                                  >
                                    {value || "--"}
                                  </Text>
                                  {trendIcon}
                                </Space>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="collapsed-category">
                  {renderCategoryHeader(category)}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState label="No Pathology Results available" />
      )}

      {/* Toolbar Actions */}
      {selectedTests.length > 0 && (
        <div className="ipd-toolbar-lab-results">
          <ToolbarActions
            showEditForm={false}
            showSelectionCount={totalSelectionCount > 0}
            showAddToDischarge={totalSelectionCount > 0}
            selectedCount={totalSelectionCount}
            totalCount={totalItemCount}
            onAddToDischarge={handleAddToDischarge}
            onPrintPreview={() => console.log("Preview")}
            onPrint={() => console.log("Print")}
            onSettings={() => console.log("Settings")}
            onDownload={() => console.log("Download")}
          />
        </div>
      )}
    </div>
  );
};

export default Pathologyresults;
