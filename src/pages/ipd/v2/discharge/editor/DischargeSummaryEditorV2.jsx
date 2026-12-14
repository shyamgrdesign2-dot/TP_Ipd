/**
 * DischargeSummaryEditorV2 (owner: discharge-editor). The v2 Discharge Summary editable form,
 * route element for /ipd/patient-details/discharge-summary (App.js: IpdUiSwitch
 * legacy={<DischargeSummary/>} v2={<DischargeSummaryEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload (draft revision and
 * normal save), GenX order sync, navigation, MRD legal hold and the Voice AI / Snap Rx hand-off
 * come from useDischargeSummaryController (shared with the legacy DischargeSummary.jsx), and each
 * section calls its own shared controller. Presentation only.
 *
 * What the legacy remote LayoutWithMenu rendered, and where it lives in v2 (kit EditorShell, the
 * shared TatvaPractice form frame rebuilt in Tesseract):
 *   back arrow (onRequestClose -> BackConfirmationModal)  EditorShell DS Header back -> V2ConfirmDialog
 *   title "Discharge Summary"                             DS Header title + patient subtitle
 *   Customise (onCustomiseClick)                          header tonal button -> CustomiseFormDrawerV2
 *   mainCta Save / "Saving..." (disabled while saving)    header primary (last), same label and rule
 *   section menu rail (items = modelData)                 EditorShell ModuleRail (scroll spy)
 *   renderHeaderSection (FilledByCard)                    FilledByLineV2 (kit FilledByStrip) strip
 *   renderSection(item) per visible section              one section component, legacy order
 *   renderBottomSection (Voice AI, custom module footer)  VoiceAssistV2 dock + renderCustomModulesFooter()
 * On narrow headers Customise folds into the "More actions" menu; Save always stays visible.
 * The editor has no other lifecycle CTA: send for approval, approve and discharge live on the
 * Discharge Summary preview (discharge/preview), not on this form.
 *
 * Read-only (MRD legal hold or router state isEditable false): legacy rendered every modelData
 * section without the LayoutWithMenu chrome (no back, Customise or Save). v2 does the same: the
 * title, then the sections. It stays outside EditorShell because the kit shell always renders a
 * back arrow, which read-only legacy did not have.
 *
 * Loading: legacy showed the full-page loader until the summary loaded (and, while editable,
 * until patientDetails exists). v2 shows a LoadingSkeleton with the real section titles.
 *
 * Props contract: none from the route; any props given are forwarded to the sections exactly as
 * the legacy renderSections forwarded `props`.
 */
import React, { Suspense, useMemo } from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { CustomiseButton, EditorShell, LoadingSkeleton, OverflowMenu, ScopeRoot, SectionCardForm, V2ConfirmDialog } from "../../kit";
import useDischargeSummaryController from "../../../dischargeSummary/useDischargeSummaryController";
import PhysicalExamination from "../../../assessmentForm/PhysicalExamination";
import FunctionalAssessment from "../../../assessmentForm/FunctionalAssessment";
import PatientInformationSectionV2 from "./sections/PatientInformationSectionV2";
import DiagnosisSurgerySectionV2 from "./sections/DiagnosisSurgerySectionV2";
import PatientHistorySectionV2 from "./sections/PatientHistorySectionV2";
import { FunctionalAssessmentSectionV2, PhysicalExaminationSectionV2 } from "./sections/AdmissionPartSectionsV2";
import CourseInHospitalSectionV2 from "./sections/CourseInHospitalSectionV2";
import OtNotesSectionV2 from "./sections/OtNotesSectionV2";
import DischargeNotesSectionV2 from "./sections/DischargeNotesSectionV2";
import DischargeAdviceSectionV2 from "./sections/DischargeAdviceSectionV2";
import FollowUpSectionV2 from "./sections/FollowUpSectionV2";
import CustomModuleSectionV2 from "./sections/CustomModuleSectionV2";
import FilledByLineV2 from "./sections/FilledByLineV2";
import LinkedSectionDrawerV2 from "./sections/LinkedSectionDrawerV2";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import { EDITOR_ICONS, editorSectionIcon } from "./editorIcons";
import useSectionNav from "./useSectionNav";
import { BACK_DIALOG, CUSTOMISE_LABEL, EDITOR_TITLE, SAVE_LABEL, SAVING_LABEL, filledByOf, patientLineOf, visibleSections } from "./dischargeEditorV2Helpers";
import styles from "./DischargeSummaryEditorV2.module.css";

/** One section: the same switch as the legacy renderSections (and the same props). */
function SectionV2({ data, props, c }) {
  if (!data || !data.id) return null;
  if (c.isCustomModuleSection(data)) {
    return <CustomModuleSectionV2 section={data} render={c.renderCustomModuleComponent} />;
  }
  const icon = editorSectionIcon(data);
  const ids = { patientId: c.patientDetails?.details?.id, admissionId: c.patientDetails?.admissionId };
  switch (data.id) {
    case "patientInformation":
      return <PatientInformationSectionV2 {...props} sectionData={data} icon={icon} />;
    case "diagnosisAndSurgery":
      return <DiagnosisSurgerySectionV2 {...props} sectionData={data} icon={icon} />;
    case "patientHistory":
      return <PatientHistorySectionV2 {...props} sectionData={data} icon={icon} />;
    case "physicalExamination":
      return (
        <PhysicalExaminationSectionV2
          {...props}
          data={data}
          icon={icon}
          assessmentData={c.assessmentData}
          onAddEdit={c.handleAddEditPhysicalExamination}
        />
      );
    case "functionalAssessment":
      return (
        <FunctionalAssessmentSectionV2
          {...props}
          data={data}
          icon={icon}
          assessmentData={c.assessmentData}
          onAddEdit={c.handleAddEditFunctionalAssessment}
        />
      );
    case "courseInHospital":
      return <CourseInHospitalSectionV2 {...props} sectionData={data} {...ids} icon={icon} />;
    case "otNotes":
      return <OtNotesSectionV2 data={data} icon={icon} isEditable={c.isEditable} onAddOtNotes={c.handleAddEditOtNotes} />;
    case "dischargeNotes":
      return <DischargeNotesSectionV2 {...props} sectionData={data} {...ids} icon={icon} />;
    case "dischargeAdvice":
      return <DischargeAdviceSectionV2 {...props} sectionData={data} {...ids} icon={icon} />;
    case "followUp":
      return <FollowUpSectionV2 {...props} sectionData={data} {...ids} icon={icon} />;
    default:
      return null;
  }
}

export default function DischargeSummaryEditorV2(props) {
  const c = useDischargeSummaryController();
  const {
    patientDetails,
    patient_data,
    isEditable,
    open,
    modelData,
    setModelData,
    dischargeSummaryState,
    isBackModalOpen,
    setIsBackModalOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    isMainCtaSubmitting,
    handleMainCtaClick,
    handleDefaultClick,
    handleSaveCustomization,
    handleCustomisationDrawerClose,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    handleBackConfirm,
    renderCustomModulesFooter,
    activeAssistantPanel,
    setActiveAssistantPanel,
    handleAIRecordingComplete,
    handleDigitizationSuccess,
    reqData,
    showPhysicalExaminationDrawer,
    showFunctionalAssessmentDrawer,
    handleAddEditPhysicalExamination,
    handleAddEditFunctionalAssessment,
    sectionData,
  } = c;

  const sections = useMemo(() => (isEditable ? visibleSections(modelData) : Array.isArray(modelData) ? modelData : []), [isEditable, modelData]);
  const sectionIds = useMemo(() => sections.map((section) => section.id).filter(Boolean), [sections]);
  const nav = useSectionNav(sectionIds);
  const patientLine = patientLineOf(patientDetails, patient_data);
  const openCustomise = () => setShowCustomisationDrawer(true);
  const moreItems = [{ id: "customise", label: CUSTOMISE_LABEL, icon: EDITOR_ICONS.customise, onClick: openCustomise }];
  const sectionTitles = sections.map((section) => section.title).filter(Boolean);
  const railSections = sections.map((section) => ({ id: section.id, label: section.title, icon: editorSectionIcon(section) }));

  const loaded = Boolean(Object.keys(dischargeSummaryState?.actualDischargeSummaryData || {})?.length);
  if (!loaded || (!patientDetails && isEditable)) {
    return (
      <ScopeRoot surface="discharge-editor" fill className={styles.page}>
        <div className={styles.body}>
          <LoadingSkeleton layout="form" sections={sectionTitles} label={`Loading ${EDITOR_TITLE}`} />
        </div>
      </ScopeRoot>
    );
  }

  const showEditor = isEditable && open && modelData?.length > 0;

  const sectionList = sections.map((section) => <SectionV2 key={section.id} data={section} props={props} c={c} />);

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
        onConfirm={handleBackConfirm}
        onCancel={() => setIsBackModalOpen(false)}
      />

      <LinkedSectionDrawerV2
        open={showPhysicalExaminationDrawer}
        title="Physical Examination"
        onClose={handleAddEditPhysicalExamination}
        onSave={handleAddEditPhysicalExamination}
        surface="discharge-editor-physical-examination"
      >
        <PhysicalExamination {...props} isEditable={true} sectionData={sectionData} showCollapsibleWrapper={false} />
      </LinkedSectionDrawerV2>

      <LinkedSectionDrawerV2
        open={showFunctionalAssessmentDrawer}
        title="Functional Assessment"
        onClose={handleAddEditFunctionalAssessment}
        onSave={handleAddEditFunctionalAssessment}
        surface="discharge-editor-functional-assessment"
      >
        <FunctionalAssessment showCollapsibleWrapper={false} {...props} isEditable={true} sectionData={sectionData} />
      </LinkedSectionDrawerV2>
    </>
  );

  if (!isEditable) {
    return (
      <ScopeRoot surface="discharge-editor" fill className={styles.page}>
        <header className={styles.head}>
          <div className={styles.titles}>
            <h1 className={styles.title}>{EDITOR_TITLE}</h1>
            {patientLine ? <p className={styles.subtitle}>{patientLine}</p> : null}
          </div>
        </header>
        <div className={styles.body} data-readonly="">
          <Suspense fallback={<LoadingSkeleton layout="form" sections={sectionTitles} label={`Loading ${EDITOR_TITLE}`} />}>
            <SectionCardForm className={styles.form}>{sectionList}</SectionCardForm>
          </Suspense>
        </div>
        {dialogs}
      </ScopeRoot>
    );
  }

  if (!showEditor) {
    return (
      <ScopeRoot surface="discharge-editor" fill className={styles.page}>
        {dialogs}
      </ScopeRoot>
    );
  }

  const filledByDetails = dischargeSummaryState.currentDischargeSummaryFilledByDetails;

  return (
    <EditorShell
      surface="discharge-editor"
      title={EDITOR_TITLE}
      subtitle={patientLine || undefined}
      onBack={() => setIsBackModalOpen(true)}
      actions={
        <>
          <CustomiseButton onClick={openCustomise} />
          <Button variant="solid" theme="primary" size="sm" onClick={handleMainCtaClick} disabled={isMainCtaSubmitting}>
            {isMainCtaSubmitting ? SAVING_LABEL : SAVE_LABEL}
          </Button>
        </>
      }
      more={<OverflowMenu items={moreItems} label="More actions" />}
      sections={railSections}
      activeId={nav.activeId}
      onSelect={nav.goTo}
      strip={filledByOf(filledByDetails) ? <FilledByLineV2 details={filledByDetails} /> : undefined}
      after={
        <>
          <VoiceAssistV2
            activeAssistantPanel={activeAssistantPanel}
            setActiveAssistantPanel={setActiveAssistantPanel}
            handleAIRecordingComplete={handleAIRecordingComplete}
            handleDigitizationSuccess={handleDigitizationSuccess}
            reqData={reqData}
          />
          {dialogs}
        </>
      }
    >
      <Suspense fallback={<LoadingSkeleton layout="form" sections={sectionTitles} label={`Loading ${EDITOR_TITLE}`} />}>
        <SectionCardForm className={styles.form}>
          {sectionList}
          <div className={styles.footer} data-field-flow="off" data-ds-bridge="custom-module-footer">
            {renderCustomModulesFooter()}
          </div>
        </SectionCardForm>
      </Suspense>
    </EditorShell>
  );
}
