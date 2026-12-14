/**
 * Patient History section of the v2 Discharge Summary editor.
 * Legacy (PatientHistory.jsx): remote CollapsibleWrapper > per child, in modelData order:
 *   presentingComplaints  ChiefComplaint (read view, isDischargeSummary) with an
 *                         "Add/Edit Presenting Complaints" GenericCard inside it, which opens the
 *                         Presenting Complaints DrawerWrapper (editable ChiefComplaint)
 *   pastMedicalHistory    PastMedicalHistory (editable, medicalHistoryData)
 *   gynecHistory          GynecHistory (editable)
 *   obstetricHistory      ObstetricHistory (editable)
 * v2: kit FormSection > parts with dashed dividers. The four clinical parts stay the legacy
 * assessment components (bridges: rich text + history drawers + OPD autofill) with the same
 * props; the GenericCard becomes a Tesseract Button with the same label and handler, styled as
 * the same full-width Add/Edit bar Past Medical History shows (owner, 07-Dec-2026),
 * passed into ChiefComplaint's children slot exactly where legacy passed the card. The drawer is
 * LinkedSectionDrawerV2. State and handlers come from usePatientHistoryController.
 */
import React from "react";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import usePatientHistoryController from "../../../../dischargeSummary/components/usePatientHistoryController";
import PastMedicalHistory from "../../../../assessmentForm/PastMedicalHistory";
import ChiefComplaint from "../../../../assessmentForm/ChiefComplaint";
import GynecHistory from "../../../../assessmentForm/GynecHistory";
import ObstetricHistory from "../../../../assessmentForm/ObstetricHistory";
import { EDITOR_ICONS } from "../editorIcons";
import { LABELS } from "../dischargeEditorV2Helpers";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import LinkedSectionDrawerV2 from "./LinkedSectionDrawerV2";
import styles from "./Sections.module.css";

export default function PatientHistorySectionV2({ icon, ...props }) {
  const {
    isEditable,
    sectionData,
    chiefComplaint,
    showAddEditPresentingComplaintsDrawer,
    medicalHistoryData,
    sectionItemData,
    handleAddEditPresentingComplaints,
    handleSavePresentingComplaints,
  } = usePatientHistoryController(props);

  return (
    <>
      <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
        <SectionParts>
          {sectionData?.children?.map((item) => {
            switch (item?.id) {
              case "presentingComplaints":
                return (
                  <RemoteEditorFrame key={`chief-complaint-${JSON.stringify(chiefComplaint)}`} kind="presenting-complaints">
                    <ChiefComplaint hideBorder={true} isEditable={false} isDischargeSummary={true} sectionData={item}>
                      <div className={styles.cta}>
                        <Button
                          variant="outline"
                          theme="primary"
                          size="md"
                          className={styles.addEditBar}
                          onClick={() => handleAddEditPresentingComplaints(item)}
                          leftIcon={<TPLibraryIcon name={EDITOR_ICONS.edit} variant="linear" size={18} />}
                        >
                          {LABELS.addEditPresentingComplaints}
                        </Button>
                      </div>
                    </ChiefComplaint>
                  </RemoteEditorFrame>
                );
              case "pastMedicalHistory":
                return (
                  <RemoteEditorFrame key={item.id} kind="past-medical-history">
                    <PastMedicalHistory
                      isEditable={true}
                      sectionData={sectionData?.children?.find((child) => child.id === "pastMedicalHistory")}
                      medicalHistoryData={medicalHistoryData}
                      isDischargeSummary={true}
                    />
                  </RemoteEditorFrame>
                );
              case "gynecHistory":
                return (
                  <RemoteEditorFrame key={item.id} kind="gynec-history">
                    <GynecHistory isEditable={true} {...props} sectionData={item} />
                  </RemoteEditorFrame>
                );
              case "obstetricHistory":
                return (
                  <RemoteEditorFrame key={item.id} kind="obstetric-history">
                    <ObstetricHistory isEditable={true} {...props} sectionData={item} />
                  </RemoteEditorFrame>
                );
              default:
                return null;
            }
          })}
        </SectionParts>
      </EditorSection>
      <LinkedSectionDrawerV2
        open={showAddEditPresentingComplaintsDrawer}
        title="Presenting Complaints"
        onClose={handleAddEditPresentingComplaints}
        onSave={handleSavePresentingComplaints}
        surface="discharge-editor-presenting-complaints"
      >
        <ChiefComplaint isEditable={true} isDischargeSummary={true} {...props} sectionData={sectionItemData} />
      </LinkedSectionDrawerV2>
    </>
  );
}
