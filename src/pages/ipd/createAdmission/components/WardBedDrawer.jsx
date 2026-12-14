import React, { useState, useMemo } from "react";
import { Input, Radio } from "antd";
import { Button, Drawer, DrawerContent, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import popupStyles from "../../presentation/IpdPopup.module.scss";
import styles from "../../presentation/IpdAdmission.module.scss";

const WardBedDrawer = ({
  open,
  onClose,
  wards = [],
  selectedWardId,
  selectedRoomId,
  onConfirm,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [tempSelectedWardId, setTempSelectedWardId] = useState(selectedWardId);
  const [tempSelectedRoomId, setTempSelectedRoomId] = useState(selectedRoomId);

  // Filter wards based on search
  const filteredWards = useMemo(() => {
    if (!searchQuery) return wards;
    return wards.filter((ward) =>
      ward.name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [wards, searchQuery]);

  // Get selected ward
  const selectedWard = useMemo(() => {
    return wards.find((w) => w._id === tempSelectedWardId);
  }, [wards, tempSelectedWardId]);

  // Get rooms for selected ward
  const rooms = useMemo(() => {
    if (!selectedWard) return [];
    return selectedWard.rooms?.filter((room) => !room.isDeleted) || [];
  }, [selectedWard]);

  // Calculate available and occupied beds
  const bedStats = useMemo(() => {
    const available = rooms.filter(
      (room) => room.available && !room.isBlocked
    ).length;
    const occupied = rooms.filter(
      (room) => !room.available && !room.isBlocked
    ).length;
    const blocked = rooms.filter((room) => room.isBlocked).length;
    return { available, occupied, blocked };
  }, [rooms]);

  const handleWardSelect = (wardId) => {
    setTempSelectedWardId(wardId);
    setTempSelectedRoomId(null); // Reset bed selection when ward changes
  };

  const handleBedSelect = (roomId) => {
    setTempSelectedRoomId(roomId);
  };

  const handleConfirm = () => {
    if (tempSelectedWardId && tempSelectedRoomId) {
      onConfirm(tempSelectedWardId, tempSelectedRoomId);
      onClose();
    }
  };

  const isConfirmDisabled = !tempSelectedWardId || !tempSelectedRoomId;

  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent
        side="right"
        width="min(100vw, 700px)"
        title="Select Ward & Bed"
        className={`${popupStyles.scope} ${styles.drawer}`}
        action={
          <Button variant="solid" theme="primary" size="sm" className={styles.confirm} onClick={handleConfirm} disabled={isConfirmDisabled}>
            Confirm
          </Button>
        }
      >
        {!tempSelectedWardId ? (
          <div className={styles.section}>
            <p className={styles.drawerLabel}>Select Ward</p>
            <Input
              placeholder="Search by Ward Name"
              prefix={<TPIcon name="search-normal" size={18} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.search}
            />
            <div className={styles.wards}>
              {filteredWards.length === 0 ? (
                <div className={styles.none}>No wards found</div>
              ) : (
                filteredWards.map((ward) => {
                  const availableBeds = ward.rooms?.filter(
                    (room) =>
                      !room.isDeleted && room.available && !room.isBlocked
                  ).length;
                  const isAvailable = availableBeds > 0;

                  return (
                    <button
                      type="button"
                      key={ward._id}
                      className={styles.choice}
                      aria-disabled={!isAvailable}
                      tabIndex={isAvailable ? 0 : -1}
                      onClick={() => isAvailable && handleWardSelect(ward._id)}
                    >
                      <span className={styles.choiceName}>{ward.name}</span>
                      <span className={`${styles.choiceMeta} ${isAvailable ? styles.free : ""}`}>
                        {`(${availableBeds} beds Available)`}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className={styles.section}>
            <p className={styles.drawerLabel}>Select Ward</p>
            <button
              type="button"
              className={styles.choice}
              onClick={() => {
                setTempSelectedWardId(null);
                setTempSelectedRoomId(null);
              }}
            >
              <span className={styles.choiceName}>{selectedWard?.name}</span>
              <TPIcon name="arrow-down4" size={16} />
            </button>
            <div className={styles.bedHead}>
              <p className={styles.drawerLabel}>Select a Bed in {selectedWard?.name}</p>
              <div className={styles.stats}>
                <span className={`${styles.stat} ${styles.available}`}>Available ({bedStats.available})</span>
                <span className={`${styles.stat} ${styles.occupied}`}>Occupied ({bedStats.occupied})</span>
                <span className={`${styles.stat} ${styles.blocked}`}>Blocked ({bedStats.blocked})</span>
              </div>
            </div>
            <div className={styles.beds}>
              {rooms.map((room) => {
                const isAvailable = room.available && !room.isBlocked;
                const isSelected = tempSelectedRoomId === room._id;

                return (
                  <div
                    key={room._id}
                    className={`${styles.choice} ${styles.bed}`}
                    aria-disabled={!isAvailable}
                    data-selected={isSelected}
                    onClick={() => isAvailable && handleBedSelect(room._id)}
                  >
                    <Radio
                      aria-label={room.name}
                      checked={isSelected}
                      disabled={!isAvailable}
                      onChange={() => isAvailable && handleBedSelect(room._id)}
                    />
                    <span className={styles.choiceName}>{room.name}</span>
                    {!isAvailable && (
                      <span className={styles.choiceMeta}>({room.isBlocked ? "Blocked" : "Occupied"})</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
};

export default WardBedDrawer;
