/**
 * Pieces shared by the two v2 Cross Referral editors: the patient line, the back confirmation
 * dialog (legacy BackConfirmationModal copy), and the read-only page (legacy `!isEditable`
 * branch: the sections of the saved customisation, no page chrome, no save bar).
 */
import React from "react";
import { ScopeRoot, SectionCardForm, V2ConfirmDialog, formatPatient } from "../../kit";
import styles from "./editorShared.module.css";

/** Legacy BackConfirmationModal copy, verbatim (its two lines joined with a space). */
export const BACK_DIALOG = Object.freeze({
  title: "You may lose your data",
  description: "Are you sure you want to leave? You will lose your unsaved data.",
  confirmLabel: "Yes Leave",
  cancelLabel: "No, Stay",
});

/** "Name (F, 18Y)" from the route state; null when the route carried no patient name. */
export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({ name, gender: d.gender || patientData?.pm_gender, age: d.age ?? patientData?.ageYears });
}

export function BackDialogV2({ open, setOpen, onConfirm }) {
  return (
    <V2ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setOpen(false);
      }}
      title={BACK_DIALOG.title}
      description={BACK_DIALOG.description}
      confirmLabel={BACK_DIALOG.confirmLabel}
      cancelLabel={BACK_DIALOG.cancelLabel}
      tone="error"
      onConfirm={onConfirm}
      onCancel={() => setOpen(false)}
    />
  );
}

export function ReadOnlyPageV2({ surface, children, after }) {
  return (
    <ScopeRoot surface={surface} fill className={styles.readOnly} data-readonly="">
      <div className={styles.readOnlyBody}>
        <SectionCardForm className={styles.form}>{children}</SectionCardForm>
      </div>
      {after}
    </ScopeRoot>
  );
}
