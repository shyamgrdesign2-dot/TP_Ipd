import React, { useMemo } from "react";
import { Table, Button, Dropdown } from "antd";
import { TPIcon, Button as TpButton } from "@dhspl-tatvacare/tesseract-ui";
import IpdSortIcon from "../../presentation/IpdSortIcon";
import IpdEmptyState from "../../presentation/IpdEmptyState";
import tableStyles from "../../presentation/IpdAuxiliaryTables.module.scss";
import { useInfiniteScroll } from "../../inPatients/hooks/useInfiniteScroll";
import "./WardsTable.scss";

const WardsTable = ({
  data,
  loading,
  onAddBeds,
  onMoreActions,
  pagination,
  onLoadMore,
  isReadOnly = false,
}) => {
  const columns = useMemo(
    () => [
      {
        title: "#",
        dataIndex: "srno",
        key: "srno",
        width: 50,
        className: "col-sno",
        render: (text, record, index) => <span>{index + 1}</span>,
      },
      {
        title: "WARD NAME",
        dataIndex: "wardName",
        key: "wardName",
        width: 200,
        className: "col-ward-name",
        render: (text) => (
          <span className="ward-table-cell ward-name-cell">{text || "-"}</span>
        ),
      },
      {
        title: "TOTAL BEDS",
        dataIndex: "totalBeds",
        key: "totalBeds",
        width: 120,
        className: "col-total-beds",
        sortIcon: (props) => <IpdSortIcon {...props} />,
        sorter: (a, b) => (a.totalBeds || 0) - (b.totalBeds || 0),
        render: (text) => (
          <span className="ward-table-cell">
            {text !== undefined ? text : "-"}
          </span>
        ),
      },
      {
        title: "AVAILABLE BEDS",
        dataIndex: "availableBeds",
        key: "availableBeds",
        width: 120,
        className: "col-available-beds",
        sortIcon: (props) => <IpdSortIcon {...props} />,
        sorter: (a, b) => (a.availableBeds || 0) - (b.availableBeds || 0),
        render: (text) => (
          <span className="ward-table-cell">
            {text !== undefined ? text : "-"}
          </span>
        ),
      },
      {
        title: "OCCUPIED BEDS",
        dataIndex: "occupiedBeds",
        key: "occupiedBeds",
        width: 120,
        className: "col-occupied-beds",
        sortIcon: (props) => <IpdSortIcon {...props} />,
        sorter: (a, b) => (a.occupiedBeds || 0) - (b.occupiedBeds || 0),
        render: (text) => (
          <span className="ward-table-cell">
            {text !== undefined ? text : "-"}
          </span>
        ),
      },
      {
        title: "BLOCKED BEDS",
        dataIndex: "blockedBeds",
        key: "blockedBeds",
        width: 120,
        className: "col-blocked-beds",
        sortIcon: (props) => <IpdSortIcon {...props} />,
        sorter: (a, b) => (a.blockedBeds || 0) - (b.blockedBeds || 0),
        render: (text) => (
          <span className="ward-table-cell">
            {text !== undefined ? text : "-"}
          </span>
        ),
      },
      {
        title: "ACTION",
        key: "action",
        width: "var(--ipd-ward-action-width, 192px)",
        fixed: "right",
        align: "right",
        className: "col-action",
        render: (_, record) => {
          // In read-only mode, only show "View Beds" if beds exist, otherwise empty
          if (isReadOnly) {
            const hasBeds =
              (record.totalBeds && record.totalBeds > 0) ||
              (record.rooms &&
                Array.isArray(record.rooms) &&
                record.rooms.length > 0);

            if (!hasBeds) {
              return null; // Empty action column
            }

            return (
              <div className="ward-table-actions">
                <Button
                  type="default"
                  onClick={() => onAddBeds?.(record)}
                  className="add-beds-button"
                >
                  View Beds
                </Button>
              </div>
            );
          }

          // Check if ward has beds
          const hasBeds =
            (record.totalBeds && record.totalBeds > 0) ||
            (record.rooms &&
              Array.isArray(record.rooms) &&
              record.rooms.length > 0);
          const buttonText = hasBeds ? "View/Edit Beds" : "Add Beds";

          return (
            <div className="ward-table-actions">
              <Button
                type="default"
                icon={
                  !hasBeds ? (
                    <TPIcon name="essential:add" size={18} />
                  ) : null
                }
                onClick={() => onAddBeds?.(record)}
                className="add-beds-button"
              >
                {buttonText}
              </Button>
              <Dropdown
                menu={{
                  items: [
                    {
                      key: "edit",
                      label: "Edit Ward Name",
                      onClick: () => onMoreActions?.(record, "edit"),
                    },
                    // Only show delete option if ward has no occupied beds
                    ...(record.occupiedBeds === 0 || !record.occupiedBeds
                      ? [
                          {
                            key: "delete",
                            label: "Delete Ward",
                            onClick: () => onMoreActions?.(record, "delete"),
                          },
                        ]
                      : []),
                    {
                      key: "add-edit-beds",
                      label: "Add/Edit Beds",
                      onClick: () => onMoreActions?.(record, "add-edit-beds"),
                    },
                  ],
                }}
                trigger={["click"]}
                placement="bottomRight"
              >
                <TpButton type="button" variant="ghost" theme="neutral" size="sm" square className="more-actions-button" aria-label="More ward actions" icon={<TPIcon name="3-dots-more" variant="bold" corner="straight" size={18} style={{ transform: "rotate(90deg)" }} />} />
              </Dropdown>
            </div>
          );
        },
      },
    ],
    [onAddBeds, onMoreActions, isReadOnly]
  );

  const tableData = useMemo(() => {
    return (
      data?.map((ward, index) => ({
        ...ward,
        key: ward.id || index,
        index: index + 1,
        originalIndex: index + 1, // Preserve original index for serial number
      })) || []
    );
  }, [data]);

  // Infinite scroll setup
  const hasMore = pagination?.totalPages > pagination?.page;
  const { lastElementRef } = useInfiniteScroll({
    hasMore: hasMore && !loading,
    isLoading: loading,
    onLoadMore: onLoadMore || (() => {}),
  });

  return (
    <div className={`wards-table-container ${tableStyles.scope}`}>
      <Table
        columns={columns.map((col, index) => {
          // Add ref to last row for infinite scroll
          if (index === columns.length - 1) {
            return {
              ...col,
              onCell: (record, rowIndex) => {
                const isLastRow = rowIndex === tableData.length - 1;
                return {
                  ref: isLastRow ? lastElementRef : null,
                  ...col.onCell?.(record, rowIndex),
                };
              },
            };
          }
          return col;
        })}
        dataSource={tableData}
        loading={loading}
        pagination={false}
        scroll={{ x: "max-content" }}
        className="wards-table"
        locale={{ emptyText: loading ? " " : <IpdEmptyState icon="hospital-bed" title="No wards found" /> }}
        rowClassName="ward-table-row"
      />
    </div>
  );
};

export default React.memo(WardsTable);
