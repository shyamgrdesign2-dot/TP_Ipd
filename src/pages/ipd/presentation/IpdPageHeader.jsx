import React from "react";
import { Button, HeroBanner, TPIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./IpdPageHeader.module.scss";

// Purpose of each page, shown behind the info icon beside its title.
const PURPOSE = {
  InPatients: "Patients admitted now. Open a patient to write notes, see results and plan the discharge.",
  "Discharge Queue": "Patients whose discharge summary is waiting for review or approval.",
  "Discharge Planned": "Patients with a planned discharge that has not started yet.",
  "Intimate Discharge": "Patients marked fit for discharge.",
  "Discharged Patients": "Past admissions, with their notes and discharge summaries.",
  "Ward & Bed Management": "Wards, their beds and how many are free, occupied or blocked.",
  "IPD Billing History": "Bills and advance deposits of admitted and discharged patients.",
  "Discharge Configuration": "Choices shown in the discharge form. The code is stored and the label is shown to users.",
  "Tatva Pendant": "Voice captures recorded with the Tatva Pendant.",
  "Research Dashboard": "Patients marked for research.",
};

// The same component and tone used by HMS V3's PageHeader. Existing actions
// remain supplied by the caller, with their permissions and callbacks intact.
export default function IpdPageHeader({ title, info = PURPOSE[title], children, onBack }) {
  const actions = React.Children.toArray(children);
  return (
    <HeroBanner
      className={`sub-header ${styles.hero}`}
      size="md"
      tone="violet"
      align="center"
      rays
      pattern
      titleSize="sm"
      title={info ? (
        <span className={styles.titleRow}>
          {title}
          <Tooltip content={info} side="bottom">
            <Button className={styles.info} variant="ghost" theme="neutral" size="sm" aria-label={`About ${title}`} icon={<TPIcon name="essential:info-circle" size={18} />} />
          </Tooltip>
        </span>
      ) : title}
      showBackButton={Boolean(onBack)}
      onBack={onBack}
      actions={actions.length ? [<div className={styles.actions} key="actions">{actions}</div>] : undefined}
    />
  );
}
