/**
 * OtNotesEditorV2 (owner: ot-editor). The v2 OT Notes editable form, route element for
 * /ipd/patient-details/ot-notes (App.js: IpdUiSwitch legacy={<OtNotes/>} v2={<OtNotesEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload and navigation comes
 * from useOtNotesController (shared with the legacy OtNotes.jsx), and each section calls its own
 * shared controller (useSurgeryDetailsController, useSurgeryTeamController,
 * useOperativeNotesController, useIntraOperativeNotesController, usePostOperativeNotesController).
 * This file is presentation only.
 *
 * What the legacy remote LayoutWithMenu rendered, and where it lives in v2 (kit EditorShell):
 *   back arrow (onRequestClose -> BackConfirmationModal)   EditorShell DS Header back -> V2ConfirmDialog
 *   title "OT Notes"                                         DS Header title + patient subtitle
 *   Autofill (shown for a new note when a previous typed OT note exists; same label)
 *                                                            header tonal button -> handleAutoFill
 *   Customise (onCustomiseClick)                             header tonal button -> CustomiseFormDrawerV2
 *   section menu rail (items = modelData)                    EditorShell ModuleRail (scroll spy)
 *   renderTopSection (FilledByCard)                          kit FilledByStrip (Date / Time / Period)
 *   renderSection(item) per visible section                  one FormSection per section, legacy order
 *   renderBottomSection (Voice AI, custom module footer)     VoiceAssistV2 dock + renderCustomModulesFooter()
 *   mainCta "Save", disabled while submitting or while a required field is missing
 *                                                            primary Save in the EditorShell header, same
 *                                                            rule (owner, 09-Dec-2026: no "Required to save"
 *                                                            line; the red asterisks mark required fields)
 * Legacy branches kept: isLoading (autofill flash) -> loading skeleton; route isEditable false ->
 * sections only (legacy renderAllSections over the saved customisation); hideLayoutWithMenu ->
 * sections only. On narrow headers Autofill and Customise fold into "More actions"; Save stays.
 *
 * Props contract: none from the route; any props given are forwarded to the sections exactly as
 * the legacy renderSections forwarded `props`.
 */
import React, { Suspense, useMemo } from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import {
  EditorShell,
  FilledByStrip,
  LoadingSkeleton,
  OverflowMenu,
  ScopeRoot,
  SectionCardForm,
  V2ConfirmDialog,
  formatPatient,
  AutofillButton,
  CustomiseButton,
} from "../../kit";
import useOtNotesController from "../../../otNotes/useOtNotesController";
import { getOtAutoFillTitle } from "../../../otNotes/otNotesHelpers";
import SurgeryDetailsSectionV2 from "./sections/SurgeryDetailsSectionV2";
import SurgeryTeamSectionV2 from "./sections/SurgeryTeamSectionV2";
import OperativeNotesSectionV2 from "./sections/OperativeNotesSectionV2";
import IntraOperativeNotesSectionV2 from "./sections/IntraOperativeNotesSectionV2";
import PostOperativeNotesSectionV2 from "./sections/PostOperativeNotesSectionV2";
import CustomModuleSectionV2 from "./sections/CustomModuleSectionV2";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import { OT_EDITOR_ICONS, otSectionIcon } from "./otEditorIcons";
import { pickedDayOnBase, pickedTimeOnBase } from "./otEditorFormat";
import { useSectionNav, visibleSections } from "./editorSections";
import styles from "./OtNotesEditorV2.module.css";

/** Legacy BackConfirmationModal copy, verbatim. */
export const BACK_DIALOG = Object.freeze({
  title: "You may lose your data",
  description: "Are you sure you want to leave? You will lose your unsaved data.",
  confirmLabel: "Yes Leave",
  cancelLabel: "No, Stay",
});

export const EDITOR_TITLE = "OT Notes";
export const CUSTOMISE_LABEL = "Customise";
export const SAVE_LABEL = "Save";

/** "Name (F, 18Y)" from the route state; null when the route carried no patient name. */
export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({ name, gender: d.gender || patientData?.pm_gender, age: d.age ?? patientData?.ageYears });
}

/** Save bar hint naming the required fields that still block Save (legacy labels). */

/** One section body, same switch and same props as the legacy renderSections. */
function SectionV2({ data, props, patientDetails, isCustomModuleSection, renderCustomModuleComponent }) {
  if (!data || !data.id) return null;
  if (isCustomModuleSection(data)) {
    return <CustomModuleSectionV2 section={data} render={renderCustomModuleComponent} />;
  }
  switch (data.id) {
    case "surgeryDetails":
      return <SurgeryDetailsSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "surgeryTeam":
      return <SurgeryTeamSectionV2 {...props} sectionData={data} />;
    case "operativeNotes":
      return <OperativeNotesSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "intraOperativeNotes":
      return <IntraOperativeNotesSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    case "postOperativeNotes":
      return <PostOperativeNotesSectionV2 {...props} sectionData={data} patientDetails={patientDetails} />;
    default:
      return null;
  }
}

export default function OtNotesEditorV2(props) {
  const {
    hideLayoutWithMenu,
    isEditable,
    isNew,
    patientDetails,
    patient_data,
    isBackModalOpen,
    setIsBackModalOpen,
    isLoading,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    otNotes,
    modelData,
    setModelData,
    profile,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    reqData,
    handleTimePeriodChange,
    autofillOtSource,
    handleDefaultClick,
    handleSaveCustomization,
    getMissingRequiredFields,
    handleMainCtaClick,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleAutoFill,
    handleBackConfirm,
  } = useOtNotesController(props);

  const sections = useMemo(() => visibleSections(modelData), [modelData]);
  const sectionIds = useMemo(() => sections.map((section) => section.id).filter(Boolean), [sections]);
  const nav = useSectionNav(sectionIds);

  const renderSection = (section) => (
    <SectionV2
      key={section.id}
      data={section}
      props={props}
      patientDetails={patientDetails}
      isCustomModuleSection={isCustomModuleSection}
      renderCustomModuleComponent={renderCustomModuleComponent}
    />
  );

  if (isLoading) {
    return (
      <ScopeRoot surface="ot-editor" fill className={styles.page}>
        <div className={styles.plain}>
          <LoadingSkeleton layout="form" sections={sections.map((section) => section.title)} label="Loading OT Notes" />
        </div>
      </ScopeRoot>
    );
  }
  // Legacy early return (unreachable while patientDetails defaults to {}), kept for parity.
  if (!patientDetails && isEditable) {
    return (
      <ScopeRoot surface="ot-editor" fill className={styles.page}>
        <div className={styles.plain}>
          <LoadingSkeleton layout="form" label="Loading patient details..." />
        </div>
      </ScopeRoot>
    );
  }

  const patientLine = patientLineOf(patientDetails, patient_data);
  const showAutoFill = !!autofillOtSource && isNew;
  const autoFillTitle = getOtAutoFillTitle(autofillOtSource);
  const openCustomise = () => setShowCustomisationDrawer(true);
  const missing = getMissingRequiredFields();
  const moreItems = [
    showAutoFill ? { id: "autofill", label: autoFillTitle, icon: OT_EDITOR_ICONS.autofill, onClick: handleAutoFill } : null,
    { id: "customise", label: CUSTOMISE_LABEL, icon: OT_EDITOR_ICONS.customise, onClick: openCustomise },
  ].filter(Boolean);

  const dialogs = (
    <>
      <CustomiseFormDrawerV2
        open={showCustomisationDrawer}
        onClose={() => setShowCustomisationDrawer(false)}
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
    </>
  );

  if (isEditable && open && modelData && !hideLayoutWithMenu) {
    const railSections = sections.map((section) => ({ id: section.id, label: section.title, icon: otSectionIcon(section) }));
    return (
      <EditorShell
        surface="ot-editor"
        title={EDITOR_TITLE}
        subtitle={patientLine || undefined}
        onBack={() => setIsBackModalOpen(true)}
        actions={
          <>
            {showAutoFill ? (
              <AutofillButton title={autoFillTitle} icon={OT_EDITOR_ICONS.autofill} onClick={handleAutoFill} />
            ) : null}
            <CustomiseButton onClick={openCustomise} />
            <Button
              variant="solid"
              theme="primary"
              size="sm"
              onClick={handleMainCtaClick}
              loading={isMainCtaSubmitting}
              disabled={isMainCtaSubmitting || missing.length > 0}
            >
              {SAVE_LABEL}
            </Button>
          </>
        }
        more={<OverflowMenu items={moreItems} label="More actions" />}
        sections={railSections}
        activeId={nav.activeId}
        onSelect={nav.goTo}
        strip={
          <>
            <FilledByStrip
              name={profile?.um_name}
              role="Doctor"
              date={filledDate}
              onDateChange={(date) => setFilledDate(pickedDayOnBase(date, filledDate))}
              time={filledAtTime}
              onTimeChange={(hhmm) => setFilledAtTime(pickedTimeOnBase(hhmm, filledAtTime))}
              period={selectedTimePeriod}
              onPeriodChange={handleTimePeriodChange}
            />
          </>
        }
        after={
          <>
            <VoiceAssistV2
              activeAssistantPanel={activeAssistantPanel}
              setActiveAssistantPanel={setActiveAssistantPanel}
              handleAIRecordingComplete={handleAIRecordingComplete}
              reqData={reqData}
              handleDigitizationSuccess={handleDigitizationSuccess}
            />
            {dialogs}
          </>
        }
      >
        <Suspense fallback={<LoadingSkeleton layout="form" sections={sections.map((section) => section.title)} label="Loading OT Notes" />}>
          <SectionCardForm className={styles.form}>
            {sections.map(renderSection)}
            <div className={styles.footer} data-field-flow="off" data-ot-bridge="custom-module-footer">
              {renderCustomModulesFooter()}
            </div>
          </SectionCardForm>
        </Suspense>
      </EditorShell>
    );
  }

  let content = null;
  if (!isEditable) {
    // Legacy renderAllSections: the saved customisation, sections only.
    content = (
      <div className={styles.plain} data-ot-branch="read-only">
        <SectionCardForm className={styles.form}>{otNotes.length > 0 ? otNotes.map(renderSection) : null}</SectionCardForm>
      </div>
    );
  } else if (open && modelData && hideLayoutWithMenu) {
    content = (
      <div className={styles.plain} data-ot-branch="embedded">
        <SectionCardForm className={styles.form}>{otNotes.length > 0 ? otNotes.map(renderSection) : null}</SectionCardForm>
      </div>
    );
  }

  return (
    <ScopeRoot surface="ot-editor" fill className={styles.page} data-readonly={!isEditable || undefined}>
      <Suspense fallback={<LoadingSkeleton layout="form" sections={sections.map((section) => section.title)} label="Loading OT Notes" />}>{content}</Suspense>
      {dialogs}
    </ScopeRoot>
  );
}
