/**
 * RecordLockedNoticeV2 (owner: shell): the v2 record-locked notice. Replaces the legacy inline,
 * hex-styled banner (patientDetails.jsx renderRecordLockedBanner and the discharge summary lock
 * notice) with a Tesseract Alert (kit V2Alert, info tone). Same wording, em dash re-punctuated.
 *
 * The host renders it only under the legacy condition (isOnlyViewMode for clinical modules,
 * isDsLocked for the discharge summary); this component does not decide whether to show.
 *
 * Props
 *   recordLabel  string   "progress notes", "the assessment form", "summary" ...
 *   lockedLabel  string   optional label for the billing-cleared sentence (default recordLabel)
 *   discharged   boolean  patient discharged (view & print) vs hospital billing cleared
 *   className    string
 */
import React from "react";
import { V2Alert } from "../kit";
import { recordLockedCopy } from "./shellHelpers";
import styles from "./RecordLockedNoticeV2.module.css";

export default function RecordLockedNoticeV2({ recordLabel, lockedLabel, discharged = false, className }) {
  return (
    <div data-shell="record-locked" className={[styles.notice, className].filter(Boolean).join(" ")}>
      <V2Alert tone="info" title={recordLockedCopy({ recordLabel, lockedLabel, discharged })} />
    </div>
  );
}
