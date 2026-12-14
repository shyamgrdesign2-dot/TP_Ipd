/**
 * ActionGroup: the icon actions of a header (record card, day group, drawer). The primary
 * action(s) stay visible; the rest sit inline when there is room and fold into one kebab
 * (OverflowMenu) when the HEADER is narrow. The header must be a size container; PreviewCard,
 * DayGroup and DrawerShell headers already are (`container: v2-head / inline-size`).
 *
 * Order rule (SPEC.md 5): Edit > Print > Download > others > destructive (danger, last, red).
 * The component does not reorder: pass actions in that order.
 *
 * Props
 *   actions   [{ id, label, icon, onClick, disabled?, disabledReason?, hidden?, danger?,
 *                primary? }]   `primary: true` keeps it visible at every width (default: the
 *                first visible action is primary). Hidden actions are dropped (parity: hide only
 *                what the legacy screen hides under the same condition).
 *   collapse  "auto" | "always" | "never"   default "auto" (container query: under 560px of
 *             header width only primaries stay inline)
 *   moreLabel string   kebab label, default "More actions"
 *   extra     node     non-icon content placed before the icons (e.g. a status Badge)
 *
 * @example
 *   <ActionGroup actions={[
 *     { id: "edit", label: "Edit", icon: V2_ICONS.edit, onClick: onEdit, primary: true },
 *     { id: "print", label: "Print", icon: V2_ICONS.print, onClick: onPrint },
 *     { id: "download", label: "Download", icon: V2_ICONS.download, onClick: onDownload },
 *   ]} />
 */
import React from "react";
import ActionIcon from "./ActionIcon";
import OverflowMenu from "./OverflowMenu";
import styles from "./ActionGroup.module.css";

export default function ActionGroup({ actions = [], collapse = "auto", moreLabel = "More actions", extra, className }) {
  const visible = actions.filter((action) => action && !action.hidden);
  if (!visible.length && !extra) return null;
  const hasExplicitPrimary = visible.some((action) => action.primary);
  const isPrimary = (action, index) => (hasExplicitPrimary ? Boolean(action.primary) : index === 0);
  const secondary = visible.filter((action, index) => !isPrimary(action, index));
  const toItem = (action) => ({
    id: action.id,
    label: action.label,
    icon: action.icon,
    onClick: action.onClick,
    disabled: action.disabled,
    danger: action.danger,
  });
  // Very narrow header (owner, 07-Dec-2026): the primary (Edit) folds into the kebab too.
  const allItems = visible.map(toItem);
  const menuItems = secondary.map((action) => ({
    id: action.id,
    label: action.label,
    icon: action.icon,
    onClick: action.onClick,
    disabled: action.disabled,
    danger: action.danger,
  }));

  return (
    <div className={[styles.group, className].filter(Boolean).join(" ")} data-collapse={collapse} data-kit="action-group">
      {extra ? <span className={styles.extra}>{extra}</span> : null}
      {visible.map((action, index) => {
        const primary = isPrimary(action, index);
        return (
          <span key={action.id || action.label} className={styles.slot} data-role={primary ? "primary" : "secondary"}>
            <ActionIcon
              icon={action.icon}
              label={action.label}
              onClick={action.onClick}
              disabled={action.disabled}
              disabledReason={action.disabledReason}
              theme={action.danger ? "error" : "primary"}
            />
          </span>
        );
      })}
      {secondary.length && collapse !== "never" ? (
        <span className={styles.more} data-role="more">
          <OverflowMenu items={menuItems} label={moreLabel} />
        </span>
      ) : null}
      {collapse === "auto" && visible.length > 1 ? (
        <span className={styles.moreAll} data-role="more-all">
          <OverflowMenu items={allItems} label="All actions" />
        </span>
      ) : null}
    </div>
  );
}
