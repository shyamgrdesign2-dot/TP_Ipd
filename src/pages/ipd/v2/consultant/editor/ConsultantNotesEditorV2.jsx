/**
 * ConsultantNotesEditorV2 (owner: consultant-editor). The v2 Consultant Notes editable form, route
 * element for /ipd/patient-details/consultant-notes (App.js: IpdUiSwitch legacy={<ConsultantNotes/>}
 * v2={<ConsultantNotesEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload and navigation comes
 * from useConsultantNotesController (shared with the legacy ConsultantNotes.jsx), and the owned
 * sections call their own shared controllers (useVitalsController, useClinicalAssessmentController,
 * useAdditionalRemarksController, useAgentAlexController). This file is presentation only.
 *
 * What the legacy remote LayoutWithMenu rendered, and where it lives in v2 (kit EditorShell, the
 * TatvaPractice form frame rebuilt in Tesseract):
 *   back (onRequestClose: resetConsultantNotes, navigate(-1), setOpen(false))  EditorShell DS Header back, same three calls, no dialog (legacy had none)
 *   title "Consultant Notes"                                DS Header title + patient subtitle "Name (F, 18Y)"
 *   Autofill (showAutoFill={!!latestNote}, autoFillTitle, onAutoFill=handleAutofillAll)   header tonal button, same label
 *   Customise (onCustomiseClick)                            header tonal button -> CustomiseFormDrawerV2
 *   section menu rail (items = modelData)                   EditorShell ModuleRail (scroll spy, useSectionNav)
 *   renderTopSection (FilledByCard, showTimePeriod false)   kit FilledByStrip (Date / Time, no Time Period)
 *   renderSection(item) per visible section                 one FormSection per section, legacy order
 *   renderBottomSection                                     VoiceAssistV2 dock (Voice AI / Snap Rx / Progress Summary)
 *                                                           + renderCustomModulesFooter() under the last section
 *   mainCta Save / "Saving..." + disabled rule              primary Save, last in the header, same rule and handler
 *   auxPanel (AgentAlex while showAgentAlex)                AgentAlexPanelV2 in the shell `after` slot: side column on
 *                                                           wide pages, right sheet on narrow
 * On narrow headers Autofill and Customise fold into the "More actions" menu; Save stays.
 *
 * Props contract: none from the route; any props given reach the sections exactly as the legacy
 * renderSections forwarded `props` (isEditable defaults to true in the controller, as legacy).
 */
import React, { Suspense, useMemo } from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { AutofillButton, CustomiseButton, EditorShell, FilledByStrip, LoadingSkeleton, OverflowMenu, ScopeRoot, SectionCardForm, formatPatient } from "../../kit";
import { resetConsultantNotes } from "../../../../../redux/ipd/consultantNotesSlice";
import useConsultantNotesController from "../../../consultantNotes/useConsultantNotesController";
import { dateToLegacy, timeOnBase } from "./sections/FilledBySectionV2";
import VitalsSectionV2 from "./sections/VitalsSectionV2";
import ClinicalAssessmentSectionV2 from "./sections/ClinicalAssessmentSectionV2";
import AdditionalRemarksSectionV2 from "./sections/AdditionalRemarksSectionV2";
import {
  CustomModuleSectionV2,
  ExaminationSectionV2,
  FluidBalanceSectionV2,
  LabInvestigationSectionV2,
  MedicationSectionV2,
} from "./sections/BridgedSectionsV2";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import AgentAlexPanelV2 from "./AgentAlexPanelV2";
import { EDITOR_ICONS, editorSectionIcon } from "./editorIcons";
import { useSectionNav, visibleSections } from "./editorSections";
import styles from "./ConsultantNotesEditorV2.module.css";

export const EDITOR_TITLE = "Consultant Notes";
export const CUSTOMISE_LABEL = "Customise";

/** "Name (F, 18Y)" from the route state; null when the route carried no patient name. */
export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({ name, gender: d.gender || patientData?.pm_gender, age: d.age ?? patientData?.ageYears });
}

/** One section body: the same switch as the legacy renderSections, same props per case. */
function SectionV2({ data, props, c }) {
  if (c.isCustomModuleSection(data)) {
    return <CustomModuleSectionV2 section={data} render={c.renderCustomModuleComponent} />;
  }
  switch (data?.id) {
    case "clinicalAssessmentPlan":
      return <ClinicalAssessmentSectionV2 {...props} sectionData={data} shouldAutofill={c.shouldAutofill} patientDetails={c.patientDetails} />;
    case "vitals":
      return <VitalsSectionV2 {...props} sectionData={data} onAutofill={c.handleAutofillVitals} />;
    case "examinations":
      return <ExaminationSectionV2 {...props} sectionData={data} patientDetails={c.patientDetails} />;
    case "fluidBalance":
      return <FluidBalanceSectionV2 {...props} sectionData={data} />;
    case "medication":
      return <MedicationSectionV2 sectionData={data} isEditable={c.isEditable} />;
    case "labInvestigation":
      return (
        <LabInvestigationSectionV2
          sectionData={data}
          investigationData={c.investigationData}
          setInvestigationData={c.handleInvestigationDataChange}
          onAutofill={c.handleAutofillLabInvestigation}
        />
      );
    case "additionalRemarks":
      return <AdditionalRemarksSectionV2 {...props} sectionData={data} shouldAutofill={c.shouldAutofill} patientDetails={c.patientDetails} />;
    default:
      return null;
  }
}

export default function ConsultantNotesEditorV2(props) {
  const c = useConsultantNotesController(props);
  const {
    isEditable,
    patientDetails,
    patient_data,
    dispatch,
    navigate,
    open,
    setOpen,
    profile,
    modelData,
    setModelData,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    isUpdating,
    isMainCtaSubmitting,
    isDataPresent,
    handleMainCtaClick,
    latestNote,
    autoFillTitle,
    handleAutofillAll,
    handleDefaultClick,
    handleSaveCustomization,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    renderCustomModulesFooter,
    activeAssistantPanel,
    setActiveAssistantPanel,
    handleAIRecordingComplete,
    consultantNotesRequestData,
    handleDigitizationSuccess,
    showProgressSummary,
    handleProgressSummaryClick,
    showAgentAlex,
    handleAgentAlexClose,
  } = c;

  const sections = useMemo(() => visibleSections(modelData), [modelData]);
  const sectionIds = useMemo(() => sections.map((section) => section.id).filter(Boolean), [sections]);
  const nav = useSectionNav(sectionIds);
  const patientLine = patientLineOf(patientDetails, patient_data);
  const showAutoFill = !!latestNote;
  const openCustomise = () => setShowCustomisationDrawer(true);
  // Legacy LayoutWithMenu onRequestClose, same three calls in the same order.
  const requestClose = () => {
    dispatch(resetConsultantNotes());
    navigate(-1);
    return setOpen(false);
  };

  const moreItems = [
    showAutoFill ? { id: "autofill", label: autoFillTitle, icon: EDITOR_ICONS.autofill, onClick: handleAutofillAll } : null,
    { id: "customise", label: CUSTOMISE_LABEL, icon: EDITOR_ICONS.customise, onClick: openCustomise },
  ].filter(Boolean);

  const railSections = sections.map((section) => ({ id: section.id, label: section.title, icon: editorSectionIcon(section) }));
  const saveLabel = isUpdating ? "Saving..." : "Save";

  const customiseDrawer = (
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
  );

  // Not open (or no model yet): legacy rendered only the Customise drawer, inside the v2 scope.
  if (!(open && modelData)) {
    return (
      <ScopeRoot surface="consultant-editor" fill className={styles.page} data-readonly={!isEditable || undefined}>
        {customiseDrawer}
      </ScopeRoot>
    );
  }

  return (
    <EditorShell
      surface="consultant-editor"
      className={[styles.shell, showAgentAlex ? styles.auxOpen : null].filter(Boolean).join(" ")}
      readOnly={!isEditable}
      title={EDITOR_TITLE}
      subtitle={patientLine || undefined}
      onBack={requestClose}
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
            data-cn-primary=""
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
          onDateChange={(date) => setFilledDate(dateToLegacy(date))}
          time={filledAtTime}
          onTimeChange={(hhmm) => setFilledAtTime(timeOnBase(hhmm, filledAtTime))}
        />
      }
      after={
        <>
          {showAgentAlex ? (
            <aside className={styles.aux} aria-label="Context panel">
              {/* Own boundary: the remote parts of the note body load without hiding the form. */}
              <Suspense fallback={null}>
                <AgentAlexPanelV2 onClose={handleAgentAlexClose} />
              </Suspense>
            </aside>
          ) : null}

          {/* Own boundary: the remote Voice AI / Snap Rx parts load without swapping the whole
              editor for the route skeleton. */}
          <Suspense fallback={null}>
            <VoiceAssistV2
              activeAssistantPanel={activeAssistantPanel}
              setActiveAssistantPanel={setActiveAssistantPanel}
              handleAIRecordingComplete={handleAIRecordingComplete}
              consultantNotesRequestData={consultantNotesRequestData}
              handleDigitizationSuccess={handleDigitizationSuccess}
              showProgressSummary={showProgressSummary}
              onProgressSummaryClick={handleProgressSummaryClick}
            />
          </Suspense>

          {customiseDrawer}
        </>
      }
    >
      <Suspense fallback={<LoadingSkeleton layout="form" sections={sections.map((section) => section.title)} label="Loading Consultant Notes" />}>
        <SectionCardForm className={styles.form}>
          {sections.map((section) => (
            <SectionV2 key={section.id} data={section} props={props} c={c} />
          ))}
          <div className={styles.footer} data-field-flow="off" data-cn-bridge="custom-module-footer">
            {renderCustomModulesFooter()}
          </div>
        </SectionCardForm>
      </Suspense>
    </EditorShell>
  );
}
