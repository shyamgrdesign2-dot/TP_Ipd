/**
 * OT Notes section of the v2 Discharge Summary editor.
 * Legacy (DischargeSummary.jsx renderSections "otNotes"): remote CollapsibleWrapper (collapsible
 * while the editor is editable, open by default) > OtNotesTimeline in lite mode > an "Add New OT
 * Notes" GenericCard that resets the OT form and opens the OT Notes editor
 * (handleAddEditOtNotes: router state fromDischargeSummary).
 * v2: kit FormSection > the OtNotesTimeline (bridge, owned by ot-preview) > a Tesseract outline
 * Button with the same label and the controller's handleAddEditOtNotes.
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { PlusGlyph } from "../../../kit";
import OtNotesTimeline from "../../../../otNotes/OtNotesTimeline";
import { LABELS } from "../dischargeEditorV2Helpers";
import EditorSection, { RemoteEditorFrame } from "./EditorSection";
import styles from "./Sections.module.css";

export default function OtNotesSectionV2({ data, icon, isEditable, onAddOtNotes }) {
  return (
    <EditorSection id={data?.id} title={data?.title} icon={icon} collapsible={isEditable}>
      <div className={styles.stack}>
        <RemoteEditorFrame kind="ot-notes-timeline">
          <OtNotesTimeline isLiteMode={true} />
        </RemoteEditorFrame>
        <div className={styles.cta}>
          <Button
            variant="outline"
            theme="neutral"
            size="sm"
            onClick={onAddOtNotes}
            leftIcon={<PlusGlyph />}
          >
            {LABELS.addNewOtNotes}
          </Button>
        </div>
      </div>
    </EditorSection>
  );
}
