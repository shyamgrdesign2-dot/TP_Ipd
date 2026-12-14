/**
 * RecordActions (kit; promoted by the integrator from the consultant / ot / crossref preview copies,
 * crossref's superset). The icon actions of a record header (day group, note card): blue tonal
 * icon buttons with a Tooltip and an aria-label (SPEC.md 5). The primary stays inline at every
 * width; the rest fold into a kebab when the header (container `v2-head`) is narrower than 560px.
 * Beyond the kit ActionGroup:
 *   - an action may carry the legacy Written | Digital `choices` (VersionChoiceMenu): its icon then
 *     opens a ChoiceMenu, and inside the kebab the choices become a headed section;
 *   - a `danger` action is red inline and red in the kebab, last.
 *
 * Props
 *   actions  [{ id, label, icon, onClick?, choices?, choiceHeading?, onChoice?, primary?, hidden?,
 *              danger? }]  render order = array order (Edit > Print > Download > destructive).
 *            `choices` uses the VersionChoiceMenu shape ({ key, label, hint, icon, disabled });
 *            `onChoice(key)` runs for a picked choice. Without choices `onClick()` runs.
 *   extra    node   non-icon content before the icons (a status badge)
 *   collapse "auto" (default, container query) | "never" (always inline)
 */
import React from "react";
import ActionIcon from "./ActionIcon";
import { V2_ICONS } from "./icons";
import ChoiceMenu from "./ChoiceMenu";
import styles from "./RecordActions.module.css";

const choiceItems = (action) =>
  (action.choices || []).map((choice) => ({
    id: `${action.id}-${choice.key}`,
    label: choice.label,
    hint: choice.hint,
    icon: choice.icon,
    disabled: !!choice.disabled,
    onSelect: () => action.onChoice?.(choice.key),
  }));

function ActionSlot({ action }) {
  if (action.choices?.length) {
    return (
      <ChoiceMenu
        icon={action.icon}
        label={action.label}
        sections={[{ id: action.id, heading: action.choiceHeading, items: choiceItems(action) }]}
      />
    );
  }
  return (
    <ActionIcon
      icon={action.icon}
      label={action.label}
      onClick={action.onClick}
      theme={action.danger ? "error" : "primary"}
      data-action={action.id}
    />
  );
}

export default function RecordActions({ actions = [], extra, collapse = "auto", moreLabel = "More actions" }) {
  const visible = actions.filter((action) => action && !action.hidden);
  if (!visible.length && !extra) return null;
  const hasPrimary = visible.some((action) => action.primary);
  const isPrimary = (action, index) => (hasPrimary ? !!action.primary : index === 0);
  const secondary = visible.filter((action, index) => !isPrimary(action, index));

  const plain = secondary
    .filter((action) => !action.choices?.length && !action.danger)
    .map((action) => ({ id: action.id, label: action.label, icon: action.icon, onSelect: action.onClick }));
  const danger = secondary
    .filter((action) => action.danger)
    .map((action) => ({ id: action.id, label: action.label, icon: action.icon, danger: true, onSelect: action.onClick }));
  const kebabSections = [
    plain.length ? { id: "plain", items: plain } : null,
    ...secondary
      .filter((action) => action.choices?.length && !action.danger)
      .map((action) => ({ id: action.id, heading: action.choiceHeading || action.label, items: choiceItems(action) })),
    danger.length ? { id: "danger", items: danger } : null,
  ].filter(Boolean);

  return (
    <div className={styles.group} data-collapse={collapse} data-kit="record-actions">
      {extra ? <span className={styles.extra}>{extra}</span> : null}
      {visible.map((action, index) => (
        <span key={action.id} className={styles.slot} data-role={isPrimary(action, index) ? "primary" : "secondary"}>
          <ActionSlot action={action} />
        </span>
      ))}
      {kebabSections.length && collapse !== "never" ? (
        <span className={styles.more} data-role="more">
          <ChoiceMenu icon={V2_ICONS.more} label={moreLabel} theme="neutral" kebab sections={kebabSections} />
        </span>
      ) : null}
    </div>
  );
}
