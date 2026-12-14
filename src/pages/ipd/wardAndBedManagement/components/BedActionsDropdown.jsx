import React from "react";
import { Dropdown } from "antd";
import { Button, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import { BED_STATUS } from "../constants";

const BedActionsDropdown = ({
  record,
  onEdit,
  onBlock,
  onUnblock,
  onDelete,
}) => {
  const isBlocked =
    record.blocked === true || record.status === BED_STATUS.BLOCKED;
  const isOccupied = record.status === BED_STATUS.OCCUPIED;

  // Build menu items conditionally
  const menuItems = [
    {
      key: "edit",
      label: "Edit Bed Name",
      onClick: () => onEdit(record),
    },
  ];

  // Only show block/unblock if bed is not occupied
  if (!isOccupied) {
    menuItems.push({
      key: isBlocked ? "unblock" : "block",
      label: isBlocked ? "Unblock Bed" : "Block Bed",
      onClick: () => (isBlocked ? onUnblock(record) : onBlock(record)),
    });
  }

  // Only show delete if bed is not occupied
  if (!isOccupied) {
    menuItems.push({
      key: "delete",
      label: "Delete Bed",
      onClick: () => onDelete(record),
    });
  }

  return (
    <Dropdown
      menu={{
        items: menuItems,
      }}
      trigger={["click"]}
      placement="bottomRight"
    >
      <Button type="button" variant="ghost" theme="neutral" size="sm" square className="more-actions-button" aria-label="More bed actions" icon={<TPIcon name="3-dots-more" variant="bold" corner="straight" size={18} style={{ transform: "rotate(90deg)" }} />} />
    </Dropdown>
  );
};

export default React.memo(BedActionsDropdown);
