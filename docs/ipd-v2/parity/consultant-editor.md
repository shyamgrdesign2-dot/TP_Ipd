# Parity: Consultant Notes editable form (consultant-editor)

Surface: Consultant Notes editor
Legacy files (HEAD 69d3d75dc): src/pages/ipd/consultantNotes/ConsultantNotes.jsx, Vitals.jsx, ClinicalAssessment.jsx, AdditionalRemarks.jsx, AgentAlex.jsx, ProgressSummary.jsx
Shared behaviour: consultantNotes/useConsultantNotesController.js, consultantNotesEditorHelpers.js, useVitalsController.js, useClinicalAssessmentController.js, useAdditionalRemarksController.js, useAgentAlexController.js
V2 files: src/pages/ipd/v2/consultant/editor/** (ConsultantNotesEditorV2.jsx, sections/*, CustomiseFormDrawerV2.jsx, VoiceAssistV2.jsx, AgentAlexPanelV2.jsx)
Entry points: route /ipd/patient-details/consultant-notes (App.js IpdUiSwitch). Router state read: patient_data, patientDetails, fromTab.
Data: redux consultantNotes (consultantNotes, currentConsultantNote, isUpdating, clinicalAssessmentPlan, vitals, additionalRemarks, fluidBalance, physicalExaminationBasicData, labInvestigation), prescription.medicationData, ipd.customization, doctors.profile, progressNotes (progressNotes, isFetched). Calls: getCustomization({doctorId}), getConsultantNotes({patientId, admissionId}) (clearMedicationData first when no current note), getProgressNotes when not fetched, updateConsultantNotes, placeZydusIpdOrderMedicineAndInvestigation (GenX2), updateCustomization.

Sections (order = modelData, customisation respected; legacy title):
  [x] Filled By (top): profile.um_name, role "Doctor", Date, Time; no Time Period (legacy showTimePeriod false)
  [x] Clinical Assessment & Plan: remote RichTextEditWrapper (templates, autofill + label, undo, Voice AI, erase, placeholder)
  [x] Vitals: every enabled vital, label, unit, placeholder, maxLength; setVitals({...vitals, [id]: value}); no autofill button (legacy ignored onAutofill)
  [x] Fluid Balance: FluidBalanceSection bridge (Fluid Input, Fluid Output, Balance auto-computed); collapsible when editable, open by default
  [x] General Examination: CNExaminationSection bridge (isConsultantNotes), Clear
  [x] Medication: MedicationsBox (MedicationBoxIpd on touch), isEditable, isIpd = isGenxIntegratedIpdHospital()
  [x] Lab Investigation: InvestigationBox (TabInvestigationBox on touch), onAutofill, functional-updater safe handler
  [x] Additional Remarks: remote RichTextEditWrapper, same props
  [x] Custom modules: renderCustomModuleSection; renderCustomModulesFooter under the last section
  [x] Hidden sections / children (Customise Your Form) stay hidden (visibleSections, LayoutWithMenu rule)
Header / toolbar actions:
  [x] Back: resetConsultantNotes, navigate(-1), setOpen(false); no confirmation (legacy had none)
  [x] Title "Consultant Notes" (+ patient line Name (F, 18Y))
  [x] Autofill From Prev. Consultant Notes (DD MMM YYYY, hh:mm A): shown when a previous TYPED note exists; fills medication + lab investigation + both rich text sections (shouldAutofill)
  [x] Customise -> "Customise Your Form" drawer: remote Customization, "Default Settings", "Save" (same handlers, same updateCustomization payloads)
  [x] Section menu rail -> section tabs (scroll spy)
  [x] Save / "Saving..."; disabled when isUpdating || isMainCtaSubmitting || !isDataPresent; double-submit lock
  [x] No ToolbarActions on this route (legacy had none)
AI (violet, behaviour unchanged):
  [x] GlobalVoiceAI launcher -> AgentAlexVoicePanel (handleAIRecordingComplete) / AgentAlexSnapRxPanel (CONSULTANT_NOTES, previousOutput, handleDigitizationSuccess); scrim while open
  [x] Progress Summary button only when !showAgentAlex && !activeAssistantPanel && progressNotes.length > 0; opens Agent Alex
  [x] Agent Alex panel: avatar, "Agent Alex", "Your personal medical assistant", close ("Close Agent Alex panel"), "Progress Notes Timeline", latest progress note (summary mode), "View Progress Notes" / "View Less"
Gates:
  [x] isEditable (route default true) forwarded to sections and boxes as legacy
  [x] GenX2 (isGenxIntegratedIpdHospital): withGenx2OrderFields payload + background CPOE order
Empty / loading / error:
  [x] Suspense fallback (legacy FullPageLoader) -> LoadingSkeleton with the real section titles
  [x] failed save: console.error only, navigation still happens (legacy)
Save payloads: useConsultantNotesRequestData via the shared controller. Identity tests: "payload identity: v2 Save sends exactly what the legacy Save sends", "GenX2 hospitals: the same order fields and the same background CPOE order in both views".
Toasts / warnings (exact text):
  [x] "Please fill in at least one field before saving!"
  [x] "Please fill recurring frequency and recurring till for recurring lab investigations."
  [x] "Consultant Notes Saved Successfully!" (antd message.open, 3s, same content)
Responsive (CSS, not checked in a browser in this run): 1024x768 [~] 768x1024 [~] 1366x900 [~] 1842x1345 [~] 480 [~]
  header actions fold to "More actions" under 560px of header; tabs scroll; Agent Alex = side column when the viewport is >= 960px (iPad landscape and up), right sheet otherwise (viewport query: a size container on .main could not restyle its own grid and would pin the fixed sheet to .main); pickers scroll sideways inside their section.
Copy: no em dash [x]  12-hour time [x] (autofill label hh:mm A, TimeField 12-hour)  "-" empties [x] (Filled By)  Name (F, 18Y) [x]
