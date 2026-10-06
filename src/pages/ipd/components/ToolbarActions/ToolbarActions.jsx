import React from "react";
import { Dropdown, Tooltip } from "antd";
import {
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip as TPTooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import "./styles.scss";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../../tabRx/components/TpMenu";
import { defaultIcons } from "../../../../assets/images/icons";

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
  showMoreActions = false,
  moreActionsMenuItems = [],
  isEditDisabled = false,
  editDisabledTooltip = "",
  // Optional leading control (e.g. the Written | Digital switch of a Tab Form
  // assessment), shown before the actions with a divider.
  leading = null,
  showSettings = true,
  editIcon = null,
  // When set (e.g. [{ key: "written", label, hint, icon }, { key: "digital", ... }]),
  // Print Preview / Print / Download first ask which version; the handler gets the key.
  printChoices = null,
  // Keeps Print / Download / More in place but disabled (e.g. a Tab Form view
  // with nothing to output yet), so the toolbar does not change shape.
  actionsDisabled = false,
  actionsDisabledTooltip = "",
}) {
  const BTN = {
    BIG: "big",
    SQUARE: "square",
  };

  const actions = [
    {
      id: "edit",
      label: editBtnText || "Edit Form",
      alt: "edit",
      type: BTN.BIG,
      onClick: onEdit,
      icon: editIcon || defaultIcons.editPrimary,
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
      show: !showAddToDischarge,
    },
    {
      id: "print",
      label: "",
      tip: "Print",
      alt: "print",
      type: BTN.SQUARE,
      onClick: onPrint,
      icon: defaultIcons.printerIcon,
      show: !showAddToDischarge,
    },
    {
      id: "settings",
      label: "",
      tip: "Print settings",
      alt: "settings",
      type: BTN.SQUARE,
      onClick: onSettings,
      icon: defaultIcons.settingsPrimaryIcon,
      show: !showAddToDischarge && showSettings,
    },
    {
      id: "download",
      label: "",
      tip: "Download PDF",
      alt: "download",
      type: BTN.SQUARE,
      onClick: onDownload,
      icon: defaultIcons.downloadIcon,
      show: !showAddToDischarge,
    },
    {
      id: "whatsapp",
      label: "",
      tip: "Send on WhatsApp",
      alt: "whatsapp",
      type: BTN.SQUARE,
      onClick: onSendToWhatsapp,
      icon: defaultIcons.whatsappPrimaryIcon,
      show: showIPDBillingHistory,
    },
  ];

  // Icon-only buttons get a Tesseract tooltip naming the action.
  const withTip = (a, node) =>
    a.tip && a.type === BTN.SQUARE ? (
      <TesseractThemeProvider key={a.id} colorScheme="light">
        <TPTooltip content={a.tip} side="top">
          {node}
        </TPTooltip>
      </TesseractThemeProvider>
    ) : (
      node
    );

  // antd Dropdown needs a DOM child it can attach its ref and click handler to;
  // the tooltip wrapper is a plain function component, so anchor on a span.
  const dropdownTrigger = (a, node) => (
    <span className="toolbar__trigger">{withTip(a, node)}</span>
  );

  // The accessible name of icon-only buttons comes from aria-label; the icon
  // itself is decorative (big buttons carry a visible label).
  const actionButton = (a, isBig, extra = {}, key = undefined) => (
    <button
      key={key}
      type="button"
      className={`action-btn ${isBig ? "is-big" : "is-square"}`}
      aria-label={isBig ? undefined : a.tip || a.label || a.alt}
      {...extra}
    >
      <span className="action-btn__icon">
        {/* An image URL, or a Tesseract icon node (e.g. the Write Form pen). */}
        {typeof a.icon === "string" ? <img src={a.icon} alt="" /> : a.icon}
      </span>
      {isBig && <span className="action-btn__label">{a.label}</span>}
    </button>
  );

  const renderAction = (a) => {
    if (!a.show) return null;

    const isBig = a.type === BTN.BIG;
    const isEditAction = a.id === "edit";
    const shouldDisable = isEditAction && isEditDisabled;

    // Output actions shown but disabled: a plain disabled button, its tooltip
    // saying why (a disabled button gets no hover, so the span carries it).
    if (!isEditAction && actionsDisabled) {
      const tip = actionsDisabledTooltip || a.tip;
      return withTip(
        { ...a, tip },
        <span className="toolbar__trigger" key={a.id}>
          {actionButton(a, isBig, {
            disabled: true,
            style: { opacity: 0.45, cursor: "not-allowed", pointerEvents: "none" },
          })}
        </span>
      );
    }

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
          {dropdownTrigger(a, actionButton(a, isBig))}
        </Dropdown>
      );
    }

    // Ask which version (written / digital) before print actions (Tesseract menu).
    if (printChoices?.length && ["preview", "print", "download"].includes(a.id)) {
      const heading = { preview: "Print Preview", print: "Print", download: "Download PDF" }[a.id];
      return (
        <Menu key={a.id}>
          {withTip(a, <MenuTrigger asChild>{actionButton(a, isBig)}</MenuTrigger>)}
          <MenuContent side="top" align="center" className="toolbar-print-choice">
            <div className="toolbar-print-choice__title">{heading}</div>
            <div className="toolbar-print-choice__divider" aria-hidden="true" />
            {printChoices.map((c) => (
              <MenuItem
                key={c.key}
                className="toolbar-print-choice__option"
                onSelect={() => a.onClick(c.key)}
              >
                {c.icon && (
                  <span className="toolbar-print-choice__icon" aria-hidden="true">
                    <TPLibraryIcon name={c.icon} variant="linear" size={20} />
                  </span>
                )}
                <div className="toolbar-print-choice__item">
                  <div className="toolbar-print-choice__label">{c.label}</div>
                  {c.hint && <div className="toolbar-print-choice__hint">{c.hint}</div>}
                </div>
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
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

    return withTip(a, button);
  };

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
          <>
            {/* Edit Form Button */}
            {showEditForm && (
              <>
                {renderAction(actions[0])}
                <span className="toolbar__divider" aria-hidden="true" />
              </>
            )}

            {/* Add to Discharge Summary Button */}
            {showAddToDischarge && (
              <>
                {renderAction(actions[1])}
                {/* <span className="toolbar__divider" aria-hidden="true" /> */}
              </>
            )}

            {/* Print Preview Button */}
            {showPreview && renderAction(actions[2])}

            {/* Action Cluster */}
            {!showAddToDischarge && (
              <>
                <div className="toolbar__cluster">
                  {renderAction(actions[3])}
                  {renderAction(actions[4])}
                </div>

                <span className="toolbar__divider" aria-hidden="true" />
              </>
            )}

            {/* Download Button */}
            {renderAction(actions[5])}

            {/* WhatsApp Button */}
            {renderAction(actions[6])}

            {showMoreActions && moreActionsMenuItems.length > 0 && (
              <>
                <span className="toolbar__divider" aria-hidden="true" />
                {renderAction({
                  id: "more-actions",
                  label: "",
                  tip: "More actions",
                  alt: "more actions",
                  type: BTN.SQUARE,
                  onClick: () => {},
                  icon: defaultIcons.morePrimaryIcon,
                  show: true,
                })}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
