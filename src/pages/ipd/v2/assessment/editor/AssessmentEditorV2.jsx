/**
 * AssessmentEditorV2 (owner: assessment-editor). The v2 Admission Assessment editable form, route
 * element for /ipd/patient-details/assessment-form (App.js: IpdUiSwitch
 * legacy={<AssessmentsForm/>} v2={<AssessmentEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload, navigation and the
 * Voice AI hand-off comes from useAssessmentsFormController (shared with the legacy
 * AssessmentsForm.jsx), and each section calls its own shared controller. Presentation only.
 *
 * What the legacy remote LayoutWithMenu rendered, and where it lives in v2:
 *   back arrow (onRequestClose -> BackConfirmationModal)  EditorShell DS Header back -> V2ConfirmDialog
 *   title "Admission Assessment"                          header title + patient subtitle
 *   Customise (onCustomiseClick)                          header tonal button -> CustomiseFormDrawerV2
 *   section menu rail (items = assessments)               EditorShell ModuleRail (scroll spy)
 *   renderTopSection (FilledByCard)                       FilledBySectionV2 = kit FilledByStrip (strip slot)
 *   renderSection(item) per visible section              one EditorSection per section, legacy order
 *   renderBottomSection (Voice AI, custom module footer)  VoiceAssistV2 dock + renderCustomModulesFooter()
 *   mainCta Save / "Saving..." (+ disabled rule)          primary Save in the EditorShell header, same rule
 * On narrow headers, Customise folds into a "More actions" menu (EditorShell `more`).
 *
 * Read-only use: the route is always opened with isEditable true (patientDetails
 * handleAddAssessmentClick). If router state ever says isEditable false, the legacy read-only
 * AssessmentsForm renders unchanged (its read view belongs to assessment-preview).
 *
 * Props contract: none from the route; any props given are forwarded to the sections exactly as
 * the legacy renderSections forwarded `props`.
 */
import React, { Suspense, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { CustomiseButton, EditorShell, LoadingSkeleton, OverflowMenu, ScopeRoot, SectionCardForm, V2ConfirmDialog } from "../../kit";
import AssessmentsForm from "../../../assessmentForm/AssessmentsForm";
import useAssessmentsFormController from "../../../assessmentForm/useAssessmentsFormController";
import BasicInfoSectionV2 from "./sections/BasicInfoSectionV2";
import PhysicalExaminationSectionV2 from "./sections/PhysicalExaminationSectionV2";
import FunctionalAssessmentSectionV2 from "./sections/FunctionalAssessmentSectionV2";
import ProvisionalDiagnosisSectionV2 from "./sections/ProvisionalDiagnosisSectionV2";
import TreatmentPlanSectionV2 from "./sections/TreatmentPlanSectionV2";
import AdditionalNotesSectionV2 from "./sections/AdditionalNotesSectionV2";
import CustomModuleSectionV2 from "./sections/CustomModuleSectionV2";
import FilledBySectionV2 from "./sections/FilledBySectionV2";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import { EDITOR_ICONS, editorSectionIcon } from "./editorIcons";
import useSectionNav from "./useSectionNav";
import {
  BACK_DIALOG,
  CUSTOMISE_LABEL,
  EDITOR_TITLE,
  SAVE_LABEL,
  SAVING_LABEL,
  patientLineOf,
  visibleSections,
} from "./assessmentEditorHelpers";
import styles from "./AssessmentEditorV2.module.css";

/** One section body: the same switch as the legacy renderSections (and the same props). */
function SectionV2({ data, props, isEditable, patientDetails, isCustomModuleSection, renderCustomModuleComponent }) {
  if (isCustomModuleSection(data)) {
    return <CustomModuleSectionV2 section={data} render={renderCustomModuleComponent} />;
  }
  switch (data?.id) {
    case "basicInfo":
      return <BasicInfoSectionV2 {...props} sectionData={data} isEditable={isEditable} patientDetails={patientDetails} />;
    case "physicalExamination":
      return <PhysicalExaminationSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "functionalAssessment":
      return <FunctionalAssessmentSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "provisionalDiagnosis":
      return <ProvisionalDiagnosisSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "treatmentPlan":
      return <TreatmentPlanSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "additionalNotes":
      return <AdditionalNotesSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    default:
      return null;
  }
}

export function AssessmentEditorFormV2(props) {
  const {
    patientDetails,
    patient_data,
    isEditable,
    setShowCustomisationDrawer,
    showCustomisationDrawer,
    isLoading,
    isMainCtaSubmitting,
    open,
    assessments,
    profile,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    handleTimePeriodChange,
    modelData,
    setModelData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    isBackModalOpen,
    setIsBackModalOpen,
    reqData,
    handleDefaultClick,
    handleSaveCustomization,
    handleMainCtaClick,
    handleBackConfirmation,
    activeAssistantPanel,
    setActiveAssistantPanel,
    handleAIRecordingComplete,
    handleCustomisationDrawerClose,
  } = useAssessmentsFormController();

  const sections = useMemo(() => visibleSections(assessments), [assessments]);
  const sectionIds = useMemo(() => sections.map((section) => section.id).filter(Boolean), [sections]);
  const nav = useSectionNav(sectionIds);
  const patientLine = patientLineOf(patientDetails, patient_data);
  const openCustomise = () => setShowCustomisationDrawer(true);
  const moreItems = [{ id: "customise", label: CUSTOMISE_LABEL, icon: EDITOR_ICONS.customise, onClick: openCustomise }];
  const railSections = sections.map((section) => ({ id: section.id, label: section.title, icon: editorSectionIcon(section) }));

  const dialogs = (
    <>
      <CustomiseFormDrawerV2
        open={showCustomisationDrawer}
        onClose={handleCustomisationDrawerClose}
        modelData={modelData}
        setModelData={setModelData}
        onDefault={handleDefaultClick}
        onSave={handleSaveCustomization}
        onRenameCustomModule={handleCustomModuleRenamed}
        onDeleteCustomModule={handleCustomModuleDeleted}
      />

      <V2ConfirmDialog
        open={isBackModalOpen}
        onOpenChange={(next) => {
          if (!next) setIsBackModalOpen(false);
        }}
        title={BACK_DIALOG.title}
        description={BACK_DIALOG.description}
        confirmLabel={BACK_DIALOG.confirmLabel}
        cancelLabel={BACK_DIALOG.cancelLabel}
        tone="error"
        onConfirm={handleBackConfirmation}
        onCancel={() => setIsBackModalOpen(false)}
      />
    </>
  );

  // Before the form opens, only the drawer and the back dialog can show (as before), still
  // inside the v2 scope.
  if (!(open && assessments)) {
    return (
      <ScopeRoot surface="assessment-editor" fill className={styles.page}>
        {dialogs}
      </ScopeRoot>
    );
  }

  return (
    <EditorShell
      surface="assessment-editor"
      readOnly={!isEditable}
      title={EDITOR_TITLE}
      subtitle={patientLine || undefined}
      onBack={() => setIsBackModalOpen(true)}
      actions={
        <>
          <CustomiseButton onClick={openCustomise} />
          <Button
            variant="solid"
            theme="primary"
            size="sm"
            onClick={handleMainCtaClick}
            disabled={isLoading || isMainCtaSubmitting}
          >
            {isLoading ? SAVING_LABEL : SAVE_LABEL}
          </Button>
        </>
      }
      more={<OverflowMenu items={moreItems} label="More actions" />}
      sections={railSections}
      activeId={nav.activeId}
      onSelect={nav.goTo}
      strip={
        <FilledBySectionV2
          filledBy={profile?.um_name}
          filledDate={filledDate}
          setFilledDate={setFilledDate}
          filledAtTime={filledAtTime}
          setFilledAtTime={setFilledAtTime}
          handleTimePeriodChange={handleTimePeriodChange}
        />
      }
      after={
        <>
          <VoiceAssistV2
            activeAssistantPanel={activeAssistantPanel}
            setActiveAssistantPanel={setActiveAssistantPanel}
            handleAIRecordingComplete={handleAIRecordingComplete}
            reqData={reqData}
          />
          {dialogs}
        </>
      }
    >
      <Suspense fallback={<LoadingSkeleton layout="form" sections={sections.map((section) => section.title)} label={`Loading ${EDITOR_TITLE}`} />}>
        <SectionCardForm className={styles.form}>
          {sections.map((section) => (
            <SectionV2
              key={section.id}
              data={section}
              props={props}
              isEditable={isEditable}
              patientDetails={patientDetails}
              isCustomModuleSection={isCustomModuleSection}
              renderCustomModuleComponent={renderCustomModuleComponent}
            />
          ))}
          <div className={styles.footer} data-field-flow="off" data-aa-bridge="custom-module-footer">
            {renderCustomModulesFooter()}
          </div>
        </SectionCardForm>
      </Suspense>
    </EditorShell>
  );
}

export default function AssessmentEditorV2(props) {
  const { state } = useLocation();
  const { isEditable = true } = state || {};
  if (!isEditable) return <AssessmentsForm {...props} />;
  return <AssessmentEditorFormV2 {...props} />;
}
