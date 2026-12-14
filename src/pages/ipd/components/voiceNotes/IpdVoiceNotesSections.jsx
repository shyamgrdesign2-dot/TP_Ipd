import { defaultIcons as assessmentIcons } from "../../../../assets/images/assessmentIcons/index";
import { defaultIcons as menuIcons } from "../../../../assets/images/icons/index";
import "./IpdVoiceNotesSections.scss";

const MODULE_ICON_MAP = {
  basicInfo: assessmentIcons.basicInfoPc,
  physicalExamination: assessmentIcons.physicalExaminationPc,
  functionalAssessment: assessmentIcons.functionalAssessmentPc,
  treatmentPlan: assessmentIcons.treatmentPlanPc,
  additionalNotes: assessmentIcons.additionalNotesPc,
  chiefComplaint: assessmentIcons.chiefComplaintPc,
  vitals: assessmentIcons.vitalsPc,
  examinations: assessmentIcons.examinationsPc,
  labInvestigation: assessmentIcons.investigationsPc,
  investigations: assessmentIcons.investigationsPc,
  medication: assessmentIcons.currentMedicationsPc,
  medications: assessmentIcons.currentMedicationsPc,
  provisionalDiagnosis: assessmentIcons.provisionalDiagnosisPc,
  dischargeMedications: assessmentIcons.currentMedicationsPc,
  dischargeVitals: assessmentIcons.vitalsPc,
  patientCondition: assessmentIcons.additionalNotesPc,
  patientHistory: assessmentIcons.basicInfoPc,
  diagnosisAndSurgery: assessmentIcons.provisionalDiagnosisPc,
  courseInHospital: assessmentIcons.treatmentPlanPc,
  dischargeAdvice: assessmentIcons.additionalNotesPc,
  followUp: assessmentIcons.additionalNotesPc,
};

const BASIC_INFO_CHILD_ICON_MAP = {
  topInformant: assessmentIcons.topInformantPc,
  presentingComplaints: assessmentIcons.presentingComplaintsPc,
  currentMedications: assessmentIcons.currentMedicationsPc,
  investigations: assessmentIcons.investigationsPc,
  pastMedicalHistory: assessmentIcons.pastMedicalHistoryPc,
  obstetricHistory: assessmentIcons.obstetricHistoryPc,
  gynecHistory: assessmentIcons.gynecHistoryPc,
};

const MODULE_CHILD_ICON_MAP = {
  vitals: assessmentIcons.vitalsPc,
  examinations: assessmentIcons.examinationsPc,
  others: assessmentIcons.othersPc,
  assessment: assessmentIcons.functionalAssessmentPc,
  referredToPhysiotherapy: assessmentIcons.referredToPhysiotherapyPc,
  immediateManagement: assessmentIcons.immediateManagementPc,
  monitoringPlan: assessmentIcons.monitoringPlanPc,
  preventiveActions: assessmentIcons.preventiveActionsPc,
  desiredOutcome: assessmentIcons.desiredOutcomePc,
  specialInstructions: assessmentIcons.specialInstructionsPc,
  dischargeCriteria: assessmentIcons.dischargeCriteriaPc,
  provisionalDiagnosis: assessmentIcons.provisionalDiagnosisPc,
  fluidInput: assessmentIcons.othersPc,
  fluidOutput: assessmentIcons.othersPc,
  balance: assessmentIcons.othersPc,
  ...BASIC_INFO_CHILD_ICON_MAP,
};

const CopyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const getSectionIcon = (section) => {
  if (section.childId && MODULE_CHILD_ICON_MAP[section.childId]) {
    return MODULE_CHILD_ICON_MAP[section.childId];
  }
  if (MODULE_ICON_MAP[section.id]) return MODULE_ICON_MAP[section.id];
  if (section.childId && assessmentIcons[`${section.childId}Pc`]) {
    return assessmentIcons[`${section.childId}Pc`];
  }
  if (section.icon && menuIcons[section.icon]) return menuIcons[section.icon];
  if (assessmentIcons[`${section.id}Pc`]) return assessmentIcons[`${section.id}Pc`];
  return assessmentIcons.basicInfoPc;
};

const IpdVoiceNotesSections = ({ sections = [], onCopySection, onCopyLine }) => {
  if (!sections.length) {
    return (
      <div className="ipd-voice-notes-sections__empty">
        No clinical notes captured.
      </div>
    );
  }

  return (
    <div className="ipd-voice-notes-sections">
      {sections.map((section) => (
        <section key={section.id} className="ipd-voice-notes-section">
          <div className="ipd-voice-notes-section__header">
            <span className="ipd-voice-notes-section__icon">
              <img src={getSectionIcon(section)} alt="" aria-hidden />
            </span>
            <span className="ipd-voice-notes-section__title">{section.title}</span>
            <button
              type="button"
              className="ipd-voice-notes-section__copy"
              aria-label={`Copy ${section.title}`}
              onClick={() => onCopySection?.(section)}
            >
              <CopyIcon />
            </button>
          </div>
          <div className="ipd-voice-notes-section__body">
            <ul className="ipd-voice-notes-section__list">
              {section.lines.map((line, index) => (
                <li
                  key={`${section.id}-${index}`}
                  className="ipd-voice-notes-section__list-item"
                >
                  <span className="ipd-voice-notes-section__line-text">{line}</span>
                  <button
                    type="button"
                    className="ipd-voice-notes-section__line-copy"
                    aria-label={`Copy ${line}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onCopyLine?.(section, index, line);
                    }}
                  >
                    <CopyIcon />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
};

export default IpdVoiceNotesSections;
