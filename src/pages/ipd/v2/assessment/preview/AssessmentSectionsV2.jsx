/**
 * The configured sections of the v2 Admission Assessment preview (owner: assessment-preview).
 *
 * Each section component calls the SAME controller its legacy section calls (extracted next to
 * the legacy files by assessment-editor), with the same props the legacy read-only mount passed
 * ({ isEditable, sectionData, patientDetails }), so mount effects and data are identical:
 *   basicInfo            useBasicInfoController            (BasicInfo.jsx)
 *   physicalExamination  usePhysicalExaminationController  (PhysicalExamination.jsx)
 *   functionalAssessment useFunctionalAssessmentController (FunctionalAssessment.jsx; its mount
 *                        effect fetchFilters({ field: "doctor" }) fires exactly as legacy)
 *   treatmentPlan        useTreatmentPlanController        (TreatmentPlan.jsx)
 *   additionalNotes      useNoteSectionController          (NoteSection.jsx)
 *   provisionalDiagnosis dischargeSummary selector of provisinalDiagnosisWrapper.jsx; the
 *                        DiagnosisPickerTable mount effect (lines 164-167 at HEAD) is repeated
 *                        verbatim, mounted under the same condition (a diagnosis exists).
 * Every "hidden when empty" rule is the legacy section's `!isEditable && ...` early return.
 *
 * Presentation (docs/ipd-v2/SPEC.md 2, 3): each configured section is an UNBOXED PreviewSection
 * (violet chip + 14/20 title) inside the one record card; its parts are SubGroups (12/16 label)
 * separated by dashed dividers; facts use ValueGrid / InlineFacts; clinical text RichTextView;
 * medications, labs and obstetric lists are ClinicalTableFrame tables.
 */
import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ClinicalTableFrame,
  InlineFacts,
  PreviewSection,
  PreviewValue,
  SectionStack,
  SubGroup as KitSubGroup,
  ValueGrid,
  ValueItem,
  sectionIcon,
} from "../../kit";
import { RichTextView } from "../../kit/bridges";
import richTextPlain from "../../kit/richTextPlain";
import { isEmptyRichText } from "../../../../../utils/utils";
import {
  getDiagnosisTemplates,
  getFrequentlySearchedDiagnosis,
} from "../../../../../redux/diagnosisSlice";
import { useAccess } from "../../../../vaccination/useAccess";
import useBasicInfoController from "../../../assessmentForm/useBasicInfoController";
import usePhysicalExaminationController from "../../../assessmentForm/usePhysicalExaminationController";
import useFunctionalAssessmentController from "../../../assessmentForm/useFunctionalAssessmentController";
import useTreatmentPlanController from "../../../assessmentForm/useTreatmentPlanController";
import useNoteSectionController from "../../../assessmentForm/useNoteSectionController";
import {
  customModuleView,
  diagnosisRows,
  examinationItems,
  functionalFacts,
  functionalValuesPresent,
  hasAnyVitalValue,
  vitalFacts,
} from "./assessmentPreviewModel";
import {
  GynecFactsV2,
  LabResultsTableV2,
  MedicalHistoryV2,
  MedicationTableV2,
  ObstetricHistoryV2,
} from "./AssessmentBlocksV2";
import styles from "./AssessmentPreview.module.css";

// Sub-group tag icons (owner, 07-Dec-2026: every sub heading is a neutral tag with an icon).
const SUB_ICONS = [
  [/complaint/i, "medical:virus"], // symptoms icon, medical/virus.svg (owner, 09-Dec-2026)
  [/med|rx|drug/i, "capsule"],
  [/lab|investigation|test/i, "test-tube"],
  [/allerg/i, "danger"],
  [/family/i, "people"],
  [/lifestyle|habit|functional|activity/i, "activity"],
  [/surg/i, "scissor"],
  [/obstetric|gyn|menstru|pregnan|gplae/i, "woman"],
  [/vital/i, "heart"],
  [/exam/i, "stethoscope"],
  [/diagnos/i, "health"],
  [/history|medical|condition/i, "heart-search"],
  [/plan|management|outcome|action|goal/i, "task-square"],
  [/informant|patient|basic/i, "personalcard"],
];
const subIcon = (label) => {
  const text = typeof label === "string" ? label : "";
  const hit = SUB_ICONS.find(([re]) => re.test(text));
  return hit ? hit[1] : "note-text";
};
const SubGroup = ({ icon, ...props }) => <KitSubGroup icon={icon || subIcon(props.label)} {...props} />;


const Section = ({ sectionData, fallbackTitle, children }) => {
  const title = sectionData?.title || fallbackTitle;
  return (
    <PreviewSection
      title={title}
      icon={sectionIcon(title, sectionData?.id)}
      data-section={sectionData?.id}
    >
      {children}
    </PreviewSection>
  );
};

/** Renders the non-null parts with dashed dividers between them. */
const Parts = ({ children }) => {
  const parts = React.Children.toArray(children).filter(Boolean);
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0];
  return <SectionStack divider="dashed">{parts}</SectionStack>;
};

const RichPart = ({ label, value }) => (
  <SubGroup label={label} className={styles.prose}>
    <RichTextView value={value} label={label} />
  </SubGroup>
);

/* ---- Basic Info (BasicInfo.jsx) ---------------------------------------------------------- */
export function BasicInfoSectionV2({ sectionData, isEditable, patientDetails }) {
  const {
    chiefComplaint,
    historyOfPresentIllness,
    labResults,
    gynecHistoryData,
    medicationData,
    obstetricDetails,
    pregnancyHistory,
    medicalHistoryData,
    topInformant,
  } = useBasicInfoController({ isEditable, sectionData, patientDetails });
  const prescriptionGynecHistory = useSelector((state) => state.prescription?.gynecHistoryData);
  const { isGynaecHistoryAccessable } = useAccess();

  const isGynecHistoryDataExists =
    gynecHistoryData && Object.keys(gynecHistoryData).length;
  if (
    !topInformant &&
    isEmptyRichText(chiefComplaint) &&
    isEmptyRichText(historyOfPresentIllness) &&
    !medicationData?.length &&
    !labResults?.length &&
    !medicalHistoryData?.length &&
    !isGynecHistoryDataExists &&
    !Object.keys(obstetricDetails)?.length &&
    !pregnancyHistory?.length
  )
    return null;

  const renderChild = (item) => {
    switch (item?.id) {
      case "topInformant":
        if (!topInformant) return null;
        return (
          <ValueGrid key={item.id} columns={4}>
            <ValueItem label={item.title} value={topInformant} />
          </ValueGrid>
        );
      case "presentingComplaints":
        if (isEmptyRichText(chiefComplaint)) return null;
        return <RichPart key={item.id} label={item.title} value={chiefComplaint} />;
      case "historyPresentIllness":
        if (isEmptyRichText(historyOfPresentIllness)) return null;
        return <RichPart key={item.id} label={item.title} value={historyOfPresentIllness} />;
      case "currentMedications":
        if (!medicationData?.length) return null;
        return (
          <SubGroup key={item.id} label="Meds (Rx)">
            <MedicationTableV2 medications={medicationData} />
          </SubGroup>
        );
      case "investigations":
        if (!labResults?.length) return null;
        return (
          <SubGroup key={item.id} label={item.title}>
            <LabResultsTableV2 labResults={labResults} caption={item.title} />
          </SubGroup>
        );
      case "pastMedicalHistory":
        if (!medicalHistoryData?.length) return null;
        return (
          <SubGroup key={item.id} label={item.title || "Past Medical History"}>
            <MedicalHistoryV2
              medicalHistoryData={medicalHistoryData}
              prescriptionGynecHistory={prescriptionGynecHistory}
              isGynaecHistoryAccessable={isGynaecHistoryAccessable}
            />
          </SubGroup>
        );
      case "gynecHistory":
        if (!isGynecHistoryDataExists) return null;
        return (
          <SubGroup key={item.id} label={item.title}>
            <GynecFactsV2 gynecHistory={gynecHistoryData} />
          </SubGroup>
        );
      case "obstetricHistory":
        if (!Object.keys(obstetricDetails)?.length && !pregnancyHistory?.length) return null;
        return (
          <SubGroup key={item.id} label={item.title}>
            <ObstetricHistoryV2
              obstetricDetails={obstetricDetails}
              pregnancyHistory={pregnancyHistory}
            />
          </SubGroup>
        );
      default:
        return null;
    }
  };

  return (
    <Section sectionData={sectionData}>
      <Parts>{(sectionData?.children || []).map(renderChild)}</Parts>
    </Section>
  );
}

/* ---- Physical Examination (PhysicalExamination.jsx, ExaminationSection.jsx, Vitals.jsx) --- */
export function PhysicalExaminationSectionV2({ sectionData, isEditable, patientDetails }) {
  const {
    physicalExaminationOthersData,
    physicalExaminationProvisionalDiagnosisData,
    physicalExaminationBasicData,
    vitalsData,
    checkExaminationDataPresent,
  } = usePhysicalExaminationController({ isEditable, sectionData, patientDetails });
  const anyVital = hasAnyVitalValue(vitalsData);

  if (
    !checkExaminationDataPresent &&
    !anyVital &&
    isEmptyRichText(physicalExaminationOthersData) &&
    isEmptyRichText(physicalExaminationProvisionalDiagnosisData)
  )
    return null;

  const renderChild = (item) => {
    switch (item?.id) {
      case "examinations": {
        if (!checkExaminationDataPresent) return null;
        const items = examinationItems(item, physicalExaminationBasicData);
        if (!items.length) return null;
        return (
          <SubGroup key={item.id} label={item.title}>
            {/* One flowing line like Vitals (owner, 07-Dec-2026): "Pallor: Present (Mild pallor
                of conjunctiva and palms) | Clubbing: Absent (No clubbing) | ...". */}
            <InlineFacts
              items={items.map((exam) => {
                const note = richTextPlain(exam.notes);
                return {
                  id: exam.id,
                  label: exam.label,
                  value:
                    exam.value || note ? (
                      <>
                        {exam.value || null}
                        {note ? <span className={styles.examNote}>{`${exam.value ? " " : ""}(${note})`}</span> : null}
                      </>
                    ) : (
                      ""
                    ),
                };
              })}
            />
          </SubGroup>
        );
      }
      case "vitals":
        if (!anyVital) return null;
        return (
          <SubGroup key={item.id} label={item.title}>
            <InlineFacts items={vitalFacts(item, vitalsData)} />
          </SubGroup>
        );
      case "others":
        if (isEmptyRichText(physicalExaminationOthersData)) return null;
        return <RichPart key={item.id} label={item.title} value={physicalExaminationOthersData} />;
      default:
        return null;
    }
  };

  const parts = (sectionData?.children || []).map(renderChild).filter(Boolean);
  return (
    <Section sectionData={sectionData}>
      {parts.length ? <Parts>{parts}</Parts> : <PreviewValue>{null}</PreviewValue>}
    </Section>
  );
}

/* ---- Functional Assessment (FunctionalAssessment.jsx) ------------------------------------ */
export function FunctionalSectionV2({ sectionData, isEditable, patientDetails }) {
  const { referredDocForReview, functionalAssessmentData } = useFunctionalAssessmentController({
    isEditable,
    sectionData,
    patientDetails,
  });
  const valuesPresent = functionalValuesPresent(functionalAssessmentData);

  if (
    !valuesPresent &&
    !referredDocForReview &&
    isEmptyRichText(functionalAssessmentData?.others)
  )
    return null;

  const renderChild = (item) => {
    switch (item?.id) {
      case "assessment": {
        const facts = functionalFacts(functionalAssessmentData);
        if (!facts.length) return null;
        return (
          <SubGroup key={item.id} label="Basic">
            <ValueGrid columns={4}>
              {facts.map((fact) => (
                <ValueItem key={fact.id} label={fact.label} value={fact.value} />
              ))}
            </ValueGrid>
          </SubGroup>
        );
      }
      case "others":
        if (isEmptyRichText(functionalAssessmentData?.others)) return null;
        return <RichPart key={item.id} label={item.title} value={functionalAssessmentData.others} />;
      case "referredToPhysiotherapy":
        if (typeof referredDocForReview === "object" && referredDocForReview?.name) return null;
        if (!referredDocForReview) return null;
        return (
          <ValueGrid key={item.id} columns={4}>
            <ValueItem label={item.title} value={referredDocForReview} />
          </ValueGrid>
        );
      default:
        return null;
    }
  };

  const parts = (sectionData?.children || []).map(renderChild).filter(Boolean);
  return (
    <Section sectionData={sectionData}>
      {parts.length ? <Parts>{parts}</Parts> : <PreviewValue>{null}</PreviewValue>}
    </Section>
  );
}

/* ---- Provisional Diagnosis (provisinalDiagnosisWrapper.jsx + DiagnosisSummaryList) -------- */
const DIAGNOSIS_COLUMNS = [
  { key: "name", title: "Diagnosis", minWidth: 200 },
  { key: "icd", title: "ICD Code", minWidth: 96 },
  { key: "notes", title: "Notes", minWidth: 200 },
];

function DiagnosisListV2({ rows, caption }) {
  const dispatch = useDispatch();
  // DiagnosisPickerTable.jsx (git HEAD 69d3d75dc) lines 164-167, verbatim: the legacy read-only
  // list mounted DiagnosisPickerTable, whose mount effect loads these lists.
  useEffect(() => {
    dispatch(getDiagnosisTemplates());
    dispatch(getFrequentlySearchedDiagnosis());
  }, [dispatch]);
  return <ClinicalTableFrame caption={caption} columns={DIAGNOSIS_COLUMNS} rows={rows} rowKey="key" />;
}

export function DiagnosisSectionV2({ sectionData }) {
  const { dischargeSummaryData } = useSelector((state) => state.dischargeSummary) || {};
  const { provisionalDiagnosis = [] } = dischargeSummaryData?.diagnosisAndSurgery || {};
  if (provisionalDiagnosis.length === 0) return null;
  const child = sectionData?.children?.[0];
  const rows = diagnosisRows(provisionalDiagnosis);
  const list = <DiagnosisListV2 rows={rows} caption={child?.title || sectionData?.title} />;
  return (
    <Section sectionData={sectionData}>
      {child?.title && child.title !== sectionData?.title ? (
        <SubGroup label={child.title}>{list}</SubGroup>
      ) : (
        list
      )}
    </Section>
  );
}

/* ---- Treatment Plan (TreatmentPlan.jsx) -------------------------------------------------- */
const TREATMENT_KEYS = ["immediateManagement", "desiredOutcome", "preventiveActions"];

export function TreatmentPlanSectionV2({ sectionData, isEditable, patientDetails }) {
  const { treatmentPlanData } = useTreatmentPlanController({ isEditable, sectionData, patientDetails });
  if (
    isEmptyRichText(treatmentPlanData?.desiredOutcome) &&
    isEmptyRichText(treatmentPlanData?.preventiveActions) &&
    isEmptyRichText(treatmentPlanData?.immediateManagement)
  )
    return null;
  return (
    <Section sectionData={sectionData}>
      <Parts>
        {(sectionData?.children || []).map((item) =>
          TREATMENT_KEYS.includes(item?.id) && !isEmptyRichText(treatmentPlanData?.[item.id]) ? (
            <RichPart key={item.id} label={item.title} value={treatmentPlanData[item.id]} />
          ) : null
        )}
      </Parts>
    </Section>
  );
}

/* ---- Additional Notes (NoteSection.jsx) -------------------------------------------------- */
const NOTE_KEYS = ["specialInstructions", "dischargeCriteria"];

export function NotesSectionV2({ sectionData, isEditable, patientDetails }) {
  const { additionalNotesData } = useNoteSectionController({ isEditable, sectionData, patientDetails });
  if (
    isEmptyRichText(additionalNotesData?.dischargeCriteria) &&
    isEmptyRichText(additionalNotesData?.specialInstructions)
  )
    return null;
  return (
    <Section sectionData={sectionData}>
      <Parts>
        {(sectionData?.children || []).map((item) =>
          NOTE_KEYS.includes(item?.id) && !isEmptyRichText(additionalNotesData?.[item.id]) ? (
            <RichPart key={item.id} label={item.title} value={additionalNotesData[item.id]} />
          ) : null
        )}
      </Parts>
    </Section>
  );
}

/* ---- Custom module (useIpdCustomModules renderCustomModuleSection) ----------------------- */
export function CustomModuleSectionV2({ section, renderCustomModuleComponent }) {
  const view = customModuleView(renderCustomModuleComponent(section));
  if (!view) return null;
  return (
    <PreviewSection title={view.title} icon={sectionIcon(view.title)} data-section={view.id}>
      <RichTextView value={view.value} label={view.title} />
    </PreviewSection>
  );
}
