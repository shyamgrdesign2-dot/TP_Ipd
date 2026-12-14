import React from "react";
import { Dropdown, Tooltip } from "antd";
import {
  TesseractThemeProvider,
  TPLibraryIcon,
} from "@dhspl-tatvacare/tesseract-ui";
import "./styles.scss";
import { defaultIcons } from "../../../../assets/images/icons";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "../../tabRx/components/TpMenu";

export default function ToolbarActions({
  showEditForm = true,
  selectedCount = 0,
  totalCount = 0,
  showSelectionCount = false,
  showAddToDischarge = false,
  showIPDBillingHistory = false,
  onEdit = () => {},
  onAddToDischarge = () => {},
  onPrintPreview = () => {},
  onPrint = () => {},
  onSettings = () => {},
  onDownload = () => {},
  editBtnText = null,
  showOnlyEditForm = false,
  onSendToWhatsapp = () => {},
  showPreview = true,
  showPrint = true,
  showSettings = true,
  showDownload = true,
  showMoreActions = false,
  moreActionsMenuItems = [],
  isEditDisabled = false,
  editDisabledTooltip = "",
  // Optional leading control (e.g. Written | Digital switch on Assessment floating toolbar).
  leading = null,
  // When set, Preview / Print / Download open Written | Digital first; handler gets the key.
  printChoices = null,
}) {
  const BTN = {
    BIG: "big",
    SQUARE: "square",
  };
  const hasMoreActions = showMoreActions && moreActionsMenuItems.length > 0;
  const canShowPreview = !showAddToDischarge && showPreview;
  const canShowPrint = !showAddToDischarge && showPrint;
  const canShowSettings = !showAddToDischarge && showSettings;
  const canShowDownload = !showAddToDischarge && showDownload;
  const hasClusterActions = canShowPrint || canShowSettings;
  const hasActionsAfterEdit =
    showAddToDischarge ||
    canShowPreview ||
    hasClusterActions ||
    canShowDownload ||
    showIPDBillingHistory ||
    hasMoreActions;
  const hasToolbarContent =
    !!leading ||
    showSelectionCount ||
    (showOnlyEditForm ? showEditForm : showEditForm || hasActionsAfterEdit);

  const actions = [
    {
      id: "edit",
      label: editBtnText || "Edit Form",
      alt: "edit",
      type: BTN.BIG,
      onClick: onEdit,
      icon: defaultIcons.editPrimary,
      show: showEditForm,
    },
    {
      id: "discharge",
      label: "Add to Discharge Summary",
      alt: "add to discharge",
      type: BTN.BIG,
      onClick: onAddToDischarge,
      icon: defaultIcons.plusIcon || defaultIcons.editPrimary,
      show: showAddToDischarge,
    },
    {
      id: "preview",
      label: "Print Preview",
      alt: "preview",
      type: BTN.BIG,
      onClick: onPrintPreview,
      icon: defaultIcons.eyeIcon,
      show: canShowPreview,
    },
    {
      id: "print",
      label: "",
      alt: "print",
      type: BTN.SQUARE,
      onClick: onPrint,
      icon: defaultIcons.printerIcon,
      show: canShowPrint,
    },
    {
      id: "settings",
      label: "",
      alt: "settings",
      type: BTN.SQUARE,
      onClick: onSettings,
      icon: defaultIcons.settingsPrimaryIcon,
      show: canShowSettings,
    },
    {
      id: "download",
      label: "",
      alt: "download",
      type: BTN.SQUARE,
      onClick: onDownload,
      icon: defaultIcons.downloadIcon,
      show: canShowDownload,
    },
    {
      id: "whatsapp",
      label: "",
      alt: "whatsapp",
      type: BTN.SQUARE,
      onClick: onSendToWhatsapp,
      icon: defaultIcons.whatsappPrimaryIcon,
      show: showIPDBillingHistory,
    },
  ];

  const actionButton = (a, isBig, extra = {}, key = undefined) => (
    <button
      key={key}
      type="button"
      className={`action-btn ${isBig ? "is-big" : "is-square"}`}
      {...extra}
    >
      <span className="action-btn__icon">
        <img src={a.icon} alt={a.alt} />
      </span>
      {isBig && <span className="action-btn__label">{a.label}</span>}
    </button>
  );

  const renderAction = (a) => {
    if (!a.show) return null;

    const isBig = a.type === BTN.BIG;
    const isEditAction = a.id === "edit";
    const shouldDisable = isEditAction && isEditDisabled;

    // Special handling for more actions dropdown
    if (a.id === "more-actions" && moreActionsMenuItems.length > 0) {
      return (
        <Dropdown
          key={a.id}
          menu={{
            items: moreActionsMenuItems,
          }}
          trigger={["click"]}
          placement="topCenter"
        >
          <button
            type="button"
            className={`action-btn ${isBig ? "is-big" : "is-square"}`}
          >
            <span className="action-btn__icon">
              <img src={a.icon} alt={a.alt} />
            </span>
            {isBig && <span className="action-btn__label">{a.label}</span>}
          </button>
        </Dropdown>
      );
    }

    // Written | Digital chooser before print / preview / download.
    if (
      printChoices?.length &&
      ["preview", "print", "download"].includes(a.id)
    ) {
      const heading = {
        preview: "Print Preview",
        print: "Print",
        download: "Download PDF",
      }[a.id];
      return (
        <TesseractThemeProvider key={a.id} colorScheme="light">
          <Menu>
            <MenuTrigger asChild>
              {actionButton(a, isBig)}
            </MenuTrigger>
            <MenuContent
              side="top"
              align="center"
              className="toolbar-print-choice"
            >
              <div className="toolbar-print-choice__title">{heading}</div>
              <div
                className="toolbar-print-choice__divider"
                aria-hidden="true"
              />
              {printChoices.map((c) => (
                <MenuItem
                  key={c.key}
                  className="toolbar-print-choice__option"
                  disabled={!!c.disabled}
                  onSelect={() => {
                    if (c.disabled) return;
                    // Let the menu unmount before heavy print work so the UI stays clickable.
                    setTimeout(() => a.onClick(c.key), 0);
                  }}
                >
                  {c.icon && (
                    <span
                      className="toolbar-print-choice__icon"
                      aria-hidden="true"
                    >
                      <TPLibraryIcon
                        name={c.icon}
                        variant="linear"
                        size={20}
                      />
                    </span>
                  )}
                  <div className="toolbar-print-choice__item">
                    <div className="toolbar-print-choice__label">{c.label}</div>
                    {c.hint && (
                      <div className="toolbar-print-choice__hint">{c.hint}</div>
                    )}
                  </div>
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </TesseractThemeProvider>
      );
    }

    const button = actionButton(
      a,
      isBig,
      {
        onClick: shouldDisable ? undefined : a.onClick,
        disabled: shouldDisable,
        style: {
          opacity: shouldDisable ? 0.5 : 1,
          cursor: shouldDisable ? "not-allowed" : "pointer",
        },
      },
      a.id
    );

    // Wrap edit button with tooltip if disabled
    if (isEditAction && shouldDisable && editDisabledTooltip) {
      return (
        <Tooltip key={a.id} title={editDisabledTooltip}>
          <span>{button}</span>
        </Tooltip>
      );
    }

    return button;
  };

  const visibleActions = [
    renderAction(actions[0]),
    renderAction(actions[1]),
    renderAction(actions[2]),
    hasClusterActions ? (
      <div key="print-settings" className="toolbar__cluster">
        {renderAction(actions[3])}
        {renderAction(actions[4])}
      </div>
    ) : null,
    renderAction(actions[5]),
    renderAction(actions[6]),
    hasMoreActions
      ? renderAction({
          id: "more-actions",
          label: "",
          alt: "more actions",
          type: BTN.SQUARE,
          onClick: () => {},
          icon: defaultIcons.morePrimaryIcon,
          show: true,
        })
      : null,
  ].filter(Boolean);

  if (!hasToolbarContent) return null;

  return (
    <div className="toolbar">
      <div className="toolbar__inner">
        {leading && (
          <>
            <div className="toolbar__leading">{leading}</div>
            <span className="toolbar__divider" aria-hidden="true" />
          </>
        )}
        {/* Selection Count */}
        {showSelectionCount && (
          <div className="toolbar__selection-count">
            <span className="selection-text">
              ({selectedCount}/{totalCount} Selected)
            </span>
          </div>
        )}
        {showOnlyEditForm ? (
          renderAction(actions[0])
        ) : (
          visibleActions.map((action, index) => (
            <React.Fragment key={action.key || index}>
              {index > 0 && (
                <span className="toolbar__divider" aria-hidden="true" />
              )}
              {action}
            </React.Fragment>
          ))
        )}
      </div>
    </div>
  );
}
