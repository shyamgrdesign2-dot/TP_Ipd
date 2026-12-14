/**
 * FilledByStrip: the forms' "Being filled by" strip (owner, 07-Dec-2026): one thin InfoStrip with
 * the doctor and role on the left and the date, time and period controls on the right, replacing
 * the big Filled By card / section in every v2 form. Controls are the kit fields (no native
 * inputs); their labels stay for screen readers and are visually hidden to keep the row thin.
 * Rendered as a band glued under the form header. Date, time, then the period as a dropdown;
 * on a narrow form the controls stay on top and "Being filled by" drops to a slim bottom row.
 *
 * Props: name, role ("Doctor"), label ("Being filled by"), date + onDateChange, time +
 * onTimeChange ("HH:mm" from TimeField, as the kit field gives it), period + onPeriodChange +
 * periodOptions, periodLocked (a derived period: shown as the disabled dropdown). A control renders only when its handler is given; values and handlers come
 * from the form's controller unchanged.
 */
import React from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import InfoStrip from "./InfoStrip";
import { DateField, SelectField, TimeField } from "./form/Fields";
import styles from "./FilledByStrip.module.css";

export const TIME_PERIOD_OPTIONS = [
  { label: "Morning", value: "Morning" },
  { label: "Afternoon", value: "Afternoon" },
  { label: "Evening", value: "Evening" },
  { label: "Night", value: "Night" },
];

// Period icons (same glyphs as the handwritten period titles).
const PERIOD_ICONS = { Morning: "sun-fog", Afternoon: "sun", Evening: "sunset", Night: "moon" };

export default function FilledByStrip({
  name,
  role = "Doctor",
  label = "Being filled by",
  date,
  onDateChange,
  time,
  onTimeChange,
  period,
  onPeriodChange,
  periodOptions = TIME_PERIOD_OPTIONS,
  periodLocked = false,
  items,
  className,
}) {
  // periodLocked (owner, 07-Dec-2026): a period the form derives from the time still shows as the
  // same dropdown, disabled, with its period icon, instead of a plain text fact.
  const showPeriod = Boolean(onPeriodChange || (periodLocked && period));
  const hasControls = onDateChange || onTimeChange || showPeriod;
  return (
    <InfoStrip
      variant="band"
      label={label}
      name={name}
      role={role}
      items={items}
      className={[styles.strip, className].filter(Boolean).join(" ")}
    >
      {hasControls ? (
        <div className={styles.controls}>
          {onDateChange ? <DateField label="Date" value={date || null} onChange={onDateChange} className={styles.date} pickerProps={{ size: "sm" }} /> : null}
          {onTimeChange ? <TimeField label="Time" value={time || null} onChange={onTimeChange} className={styles.time} pickerProps={{ size: "sm" }} /> : null}
          {showPeriod ? (
            <SelectField
              options={periodOptions}
              value={period}
              onChange={onPeriodChange}
              disabled={!onPeriodChange}
              className={styles.period}
              dropdownProps={{
                ariaLabel: "Time period",
                size: "sm",
                leadingIcon: PERIOD_ICONS[period] ? <TPLibraryIcon name={PERIOD_ICONS[period]} variant="linear" size={16} /> : undefined,
              }}
            />
          ) : null}
        </div>
      ) : null}
    </InfoStrip>
  );
}
