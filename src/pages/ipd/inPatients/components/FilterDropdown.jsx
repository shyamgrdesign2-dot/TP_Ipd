import popupStyles from "../../presentation/IpdPopup.module.scss";
import React, { useState, useRef, useEffect } from "react";
import { Drawer, Popover } from "antd";
import { Button as TesseractButton, TPIcon, InputBox } from "@dhspl-tatvacare/tesseract-ui";
import "./FilterDropdown.scss";
import styles from "../../presentation/IpdFilters.module.scss";
import { ipdPickerAlignment } from "../../presentation/ipdPickerAlignment";
import { isMobile } from "react-device-detect";

const FilterDropdown = ({
  title,
  placeholder,
  items,
  onFilterChange,
  searchPlaceholder = "Search",
  selectedItems: propSelectedItems = [],
  iconOnly = false,
  formatName = (name) => name,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItems, setSelectedItems] = useState(propSelectedItems);
  const [tempSelectedItems, setTempSelectedItems] = useState([]);
  const dropdownRef = useRef(null);
  const panelRef = useRef(null);
  const keyboardOpen = useRef(false);
  const focusTrigger = () => dropdownRef.current?.querySelector("[data-ipd-filter-trigger]")?.focus();

  const showSearchBar = items.length > 6;

  // Sync internal state with prop when it changes (e.g., on page refresh)
  useEffect(() => {
    setSelectedItems(propSelectedItems);
  }, [propSelectedItems]);

  // Helper function to get the display name for an item (handles both name and title properties)
  const getItemDisplayName = (item) => {
    return item.name || item.title || "";
  };

  const filteredItems = items.filter((item) =>
    getItemDisplayName(item).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleDropdown = (event) => {
    keyboardOpen.current = event.detail === 0;
    if (isMobile && showSearchBar) {
      setDrawerVisible(true);
    } else {
      setIsOpen((open) => !open);
    }
    setTempSelectedItems([...selectedItems]);
  };

  const handleItemSelect = (itemId) => {
    const itemIdString = String(itemId);
    if (tempSelectedItems.some((id) => String(id) === itemIdString)) {
      setTempSelectedItems(
        tempSelectedItems.filter((id) => String(id) !== itemIdString)
      );
    } else {
      setTempSelectedItems([...tempSelectedItems, itemId]);
    }
  };

  const handleApplyFilter = () => {
    if (isMobile && showSearchBar) {
      setDrawerVisible(false);
    } else {
      setIsOpen(false);
    }
    setSelectedItems(tempSelectedItems);
    onFilterChange(tempSelectedItems);
    setSearchQuery("");
    if (!drawerVisible) focusTrigger();
  };

  const handleClearFilter = () => {
    if (isMobile && showSearchBar) {
      setDrawerVisible(false);
    } else {
      setIsOpen(false);
    }
    setTempSelectedItems([]);
    setSelectedItems([]);
    setSearchQuery("");
    onFilterChange([]);
    if (!drawerVisible) focusTrigger();
  };

  const handleDrawerClose = () => {
    setDrawerVisible(false);
    setTempSelectedItems([...selectedItems]);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const dismiss = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setIsOpen(false);
      focusTrigger();
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [isOpen]);

  // Find the name of the selected item if only one is selected
  const getDisplayText = () => {
    if (selectedItems.length === 0) {
      return placeholder;
    } else if (selectedItems.length === 1) {
      const selectedItem = items.find(
        (item) => String(item.id) === String(selectedItems[0])
      );
      return selectedItem ? formatName(getItemDisplayName(selectedItem)) : placeholder;
    } else {
      // For multiple selections, show the category name (without "All")
      // For example: "All Doctor" becomes "Doctors", "All Ward" becomes "Wards"
      if (placeholder.startsWith("All")) {
        const category = placeholder.split(" ")[1];
        return category.endsWith("s") ? category : category + "s"; // Add plural 's' to make "Doctor" -> "Doctors"
      }
      return placeholder;
    }
  };

  // Render the filter items list (used in both dropdown and drawer)
  const renderFilterItems = () => {
    const currentSelections = tempSelectedItems;

    return (
      <div className="items-list">
        {filteredItems.map((item, i) => {
          const isSelected = currentSelections.some(
            (id) => String(id) === String(item.id)
          );
          return (
            <div
              key={`${item.id}-${i}`}
              className={`item ${isSelected ? "selected" : ""}`}
            >
              <label className="checkbox-container">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleItemSelect(item.id)}
                />
                <span className="checkmark"></span>
                <span className="item-name">{formatName(getItemDisplayName(item))}</span>
              </label>
            </div>
          );
        })}
      </div>
    );
  };

  // Render search bar (used in both dropdown and drawer)
  const renderSearchBar = () => {
    return (
      <div className="search-container">
        <InputBox
          size="sm" fullWidth
          leftIcon={<TPIcon name="search-normal" size={16} />}
          placeholder={searchPlaceholder}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>
    );
  };

  const ApplyFilter = () => {
    const hasAppliedSelection = selectedItems.length > 0;
    const hasTempSelection = tempSelectedItems.length > 0;

    return (
      <TesseractButton
        size="sm" variant="solid" theme="primary"
        className="apply-filter"
        onClick={handleApplyFilter}
        disabled={!hasTempSelection && !hasAppliedSelection}
      >
        Apply Filter{" "}
        {tempSelectedItems.length > 0 && `(${tempSelectedItems.length})`}
      </TesseractButton>
    );
  };

  const ClearFilter = () => {
    const hasAppliedSelection = selectedItems.length > 0;
    const hasTempSelection = tempSelectedItems.length > 0;

    return (
      <TesseractButton
        size="sm" variant="link" theme="neutral"
        className="clear-filter"
        onClick={handleClearFilter}
        disabled={!hasTempSelection && !hasAppliedSelection}
      >
        Clear Filter
      </TesseractButton>
    );
  };

  const panel = (
    <div className="dropdown-content" ref={panelRef} role="dialog" aria-label={title} tabIndex={-1}>
      <div className="filter-header">{title}</div>
      {showSearchBar && renderSearchBar()}
      {renderFilterItems()}
      <div className="filter-actions"><ApplyFilter /><ClearFilter /></div>
    </div>
  );
  const trigger = <TesseractButton
        type="button"
        variant="solid"
        theme="neutral"
        size="sm"
        rightIcon={!iconOnly ? <TPIcon name="chevron-down" size={16} className={styles.chevron} /> : undefined}
        icon={iconOnly ? <TPIcon name="filter" size={14} /> : undefined}
        aria-label={iconOnly ? title : undefined}
        title={iconOnly ? title : undefined}
        data-ipd-filter-trigger=""
        data-applied={selectedItems.length > 0}
        aria-expanded={isOpen || drawerVisible}
        aria-haspopup="dialog"
        className={`filter-select ${styles.trigger} ${iconOnly ? styles.columnTrigger : ""} ${
          selectedItems.length > 0 ? "filter-active" : ""
        }`}
        onClick={toggleDropdown}
      >
        {!iconOnly && <span className="select-placeholder">
          <span className="filter-text">{getDisplayText()}</span>
          {selectedItems.length > 1 && (
            <span className="count-badge">{selectedItems.length}</span>
          )}
        </span>}
      </TesseractButton>;

  return (
    <div className={`filter-dropdown ${iconOnly ? styles.columnFilter : ""}`} ref={dropdownRef}>
      <Popover
        open={isOpen}
        placement="bottomLeft"
        align={ipdPickerAlignment}
        trigger={[]}
        arrow={false}
        afterOpenChange={(open) => {
          if (open && keyboardOpen.current) panelRef.current?.focus({ preventScroll: true });
        }}
        overlayClassName={`${popupStyles.scope} ${styles.filterPopup}`}
        content={<div className="filter-dropdown">{panel}</div>}
      >
        {trigger}
      </Popover>

      {/* Ant Design Drawer for mobile/tablet with search */}
      <Drawer
        title={
          <div className="d-flex align-items-center justify-content-between filter-drawer-header">
            <span className="filter-drawer-title">{title}</span>
            <div className="d-flex align-items-center gap-18">
              <ClearFilter />
              <ApplyFilter />
            </div>
          </div>
        }
        placement="right"
        onClose={handleDrawerClose}
        open={drawerVisible}
        width="min(585px, 100vw)"
        className={`filter-drawer ${popupStyles.scope} ${styles.drawer}`}
      >
        {showSearchBar && renderSearchBar()}
        {renderFilterItems()}
      </Drawer>
    </div>
  );
};

export default FilterDropdown;
