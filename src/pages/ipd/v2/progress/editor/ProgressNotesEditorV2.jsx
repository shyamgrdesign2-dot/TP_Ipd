/**
 * ProgressNotesEditorV2 (owner: progress-editor). The v2 Progress Notes editable form, route
 * element for /ipd/patient-details/progress-notes (App.js: IpdUiSwitch legacy={<ProgressNotes/>}
 * v2={<ProgressNotesEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload and navigation comes
 * from useProgressNotesController (shared with the legacy progressNotes.jsx), and each section
 * calls its own shared controller (useChiefComplaintController, useFindingsController,
 * useVitalsController, useAdditionalRemarksController). This file is presentation only.
 *
 * What the legacy remote LayoutWithMenu rendered, and where it lives in v2:
 *   back arrow (onRequestClose -> BackConfirmationModal)   EditorShell DS Header back -> V2ConfirmDialog
 *   title "Progress Notes"                                   header h1 (18/26) + patient subtitle
 *   Autofill (showAutoFill / autoFillTitle / onAutoFill)     header outline button, same label
 *   Customise (onCustomiseClick)                             header outline button -> CustomiseFormDrawerV2
 *   section menu rail (items = modelData)                    section Tabs under the title (scroll spy)
 *   renderTopSection (FilledByCard)                          kit FilledByStrip (Date / Time / Period)
 *   renderSection(item) per visible section                  one FormSection per section, legacy order
 *   renderBottomSection (Voice AI, custom module footer)     VoiceAssistV2 dock + renderCustomModulesFooter()
 *   mainCta Save / "Saving..." + disabled rule               primary Save in the EditorShell header, same rule
 * Below 560px of header width, Autofill and Customise fold into a "More actions" menu.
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
  SectionCardForm,
  V2ConfirmDialog,
  formatPatient,
  AutofillButton,
  CustomiseButton,
} from "../../kit";
import { formatDateWithTime } from "../../../../../utils/utils";
import useProgressNotesController from "../../../progressNotes/useProgressNotesController";
import ChiefComplaintSectionV2 from "./sections/ChiefComplaintSectionV2";
import FindingsSectionV2 from "./sections/FindingsSectionV2";
import VitalsSectionV2 from "./sections/VitalsSectionV2";
import ExaminationSectionV2 from "./sections/ExaminationSectionV2";
import AdditionalRemarksSectionV2 from "./sections/AdditionalRemarksSectionV2";
import CustomModuleSectionV2 from "./sections/CustomModuleSectionV2";
import { timeOnBase } from "./sections/FilledBySectionV2";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import { EDITOR_ICONS, editorSectionIcon } from "./editorIcons";
import { useSectionNav, visibleSections } from "./editorSections";
import styles from "./ProgressNotesEditorV2.module.css";

/** Legacy BackConfirmationModal copy, verbatim. */
export const BACK_DIALOG = Object.freeze({
  title: "You may lose your data",
  description: "Are you sure you want to leave? You will lose your unsaved data.",
  confirmLabel: "Yes Leave",
  cancelLabel: "No, Stay",
});

export const EDITOR_TITLE = "Progress Notes";
export const CUSTOMISE_LABEL = "Customise";

/** Legacy autoFillTitle, verbatim. */
export const autoFillTitleOf = (lastTypedProgress) =>
  lastTypedProgress
    ? `Autofill From Prev. Progress Notes (${formatDateWithTime(lastTypedProgress.createdAt)})`
    : "No previous progress notes available";

/** "Name (F, 18Y)" from the route state; null when the route carried no patient name. */
export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({ name, gender: d.gender || patientData?.pm_gender, age: d.age ?? patientData?.ageYears });
}

/** One section body, same switch as the legacy renderSections. */
function SectionV2({ data, props, shouldAutofill, isCustomModuleSection, renderCustomModuleComponent }) {
  if (isCustomModuleSection(data)) {
    return <CustomModuleSectionV2 section={data} render={renderCustomModuleComponent} />;
  }
  switch (data?.id) {
    case "chiefComplaint":
      return <ChiefComplaintSectionV2 {...props} sectionData={data} shouldAutofill={shouldAutofill} />;
    case "findings":
      return <FindingsSectionV2 {...props} sectionData={data} shouldAutofill={shouldAutofill} />;
    case "vitals":
      return <VitalsSectionV2 {...props} sectionData={data} shouldAutofill={shouldAutofill} />;
    case "examinations":
      return <ExaminationSectionV2 {...props} sectionData={data} />;
    case "additionalRemarks":
      return <AdditionalRemarksSectionV2 {...props} sectionData={data} shouldAutofill={shouldAutofill} />;
    default:
      return null;
  }
}

export default function ProgressNotesEditorV2(props) {
  const {
    isEditable,
    patientDetails,
    patient_data,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    filledDate,
    filledAtTime,
    shouldAutofill,
    activeAssistantPanel,
    setActiveAssistantPanel,
    handleFilledDateChange,
    handleFilledTimeChange,
    isUpdating,
    lastTypedProgress,
    profile,
    modelData,
    setModelData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    isDataPresent,
    progressNotesRequestData,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleMainCtaClick,
    handleAutofillAll,
    selectedTimePeriod,
    handleTimePeriodChange,
    handleDefaultClick,
    handleSaveCustomization,
    handleBackConfirmation,
    isMainCtaSubmitting,
  } = useProgressNotesController();

  const sections = useMemo(() => visibleSections(modelData), [modelData]);
  const sectionIds = useMemo(() => sections.map((section) => section.id).filter(Boolean), [sections]);
  const nav = useSectionNav(sectionIds);
  const patientLine = patientLineOf(patientDetails, patient_data);
  const autoFillTitle = autoFillTitleOf(lastTypedProgress);
  const showAutoFill = !!lastTypedProgress;
  const openCustomise = () => setShowCustomisationDrawer(true);

  const moreItems = [
    showAutoFill ? { id: "autofill", label: autoFillTitle, icon: EDITOR_ICONS.autofill, onClick: handleAutofillAll } : null,
    { id: "customise", label: CUSTOMISE_LABEL, icon: EDITOR_ICONS.customise, onClick: openCustomise },
  ].filter(Boolean);

  const railSections = sections.map((section) => ({ id: section.id, label: section.title, icon: editorSectionIcon(section) }));
  const saveLabel = isUpdating ? "Saving..." : "Save";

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
        onConfirm={handleBackConfirmation}
        onCancel={() => setIsBackModalOpen(false)}
      />
    </>
  );

  if (!(open && modelData)) return dialogs;

  return (
    <EditorShell
      surface="progress-editor"
      readOnly={!isEditable}
      title={EDITOR_TITLE}
      subtitle={patientLine || undefined}
      onBack={() => setIsBackModalOpen(true)}
      actions={
        <>
          {showAutoFill ? (
            <AutofillButton title={autoFillTitle} icon={EDITOR_ICONS.autofill} onClick={handleAutofillAll} />
          ) : null}
          <CustomiseButton onClick={openCustomise} />
          <Button
            variant="solid"
            theme="primary"
            size="sm"
            onClick={handleMainCtaClick}
            disabled={isUpdating || isMainCtaSubmitting || !isDataPresent}
          >
            {saveLabel}
          </Button>
        </>
      }
      more={<OverflowMenu items={moreItems} label="More actions" />}
      sections={railSections}
      activeId={nav.activeId}
      onSelect={nav.goTo}
      strip={
        <FilledByStrip
          name={profile?.um_name}
          role="Doctor"
          date={filledDate}
          onDateChange={(date) => handleFilledDateChange(date)}
          time={filledAtTime}
          onTimeChange={(hhmm) => handleFilledTimeChange(timeOnBase(hhmm, filledAtTime))}
          period={selectedTimePeriod}
          onPeriodChange={handleTimePeriodChange}
        />
      }
      after={
        <>
          <VoiceAssistV2
            activeAssistantPanel={activeAssistantPanel}
            setActiveAssistantPanel={setActiveAssistantPanel}
            handleAIRecordingComplete={handleAIRecordingComplete}
            progressNotesRequestData={progressNotesRequestData}
            handleDigitizationSuccess={handleDigitizationSuccess}
          />
          {dialogs}
        </>
      }
    >
      <Suspense fallback={<LoadingSkeleton layout="form" sections={sections.map((section) => section.title)} label="Loading Progress Notes" />}>
        <SectionCardForm className={styles.form}>
          {sections.map((section) => (
            <SectionV2
              key={section.id}
              data={section}
              props={props}
              shouldAutofill={shouldAutofill}
              isCustomModuleSection={isCustomModuleSection}
              renderCustomModuleComponent={renderCustomModuleComponent}
            />
          ))}
          <div className={styles.footer} data-field-flow="off" data-pn-bridge="custom-module-footer">
            {renderCustomModulesFooter()}
          </div>
        </SectionCardForm>
      </Suspense>
    </EditorShell>
  );
}
