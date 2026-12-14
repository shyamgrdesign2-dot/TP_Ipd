/**
 * TypedAssessmentPreviewV2: the read-only typed Admission Assessment (owner: assessment-preview).
 *
 * Legacy rendered this by mounting AssessmentsForm (isEditable from location state, false on
 * the workspace). v2 calls the SAME controller AssessmentsForm calls
 * (assessmentForm/useAssessmentsFormController.js, moved verbatim by assessment-editor), so the
 * mount effects (customization, template lists, custom-module hydration, the navigate(-1)
 * guard) and the data are identical. Section effects come from the section controllers
 * (AssessmentSectionsV2.jsx).
 *
 * Layout (owner, 07-Dec-2026): no outer record card. A subtle violet "Created by" InfoStrip card on
 * top, then the configured sections in the configured order as light tonal section cards, then
 * the "Last filled by" strip in the same card style at the bottom.
 * Empty: EmptyState (legacy rendered nothing). Loading: skeleton with the real titles.
 */
import React from "react";
import {
  EmptyState,
  InfoStrip,
  LoadingSkeleton,
  SectionStack,
  V2_ICONS,
  formatDate,
  formatDateTime12,
  formatTime12,
} from "../../kit";
import useAssessmentsFormController from "../../../assessmentForm/useAssessmentsFormController";
import { filledByModel } from "./assessmentPreviewModel";
import {
  BasicInfoSectionV2,
  CustomModuleSectionV2,
  DiagnosisSectionV2,
  FunctionalSectionV2,
  NotesSectionV2,
  PhysicalExaminationSectionV2,
  TreatmentPlanSectionV2,
} from "./AssessmentSectionsV2";
import styles from "./AssessmentPreview.module.css";

const SECTION_VIEWS = {
  basicInfo: BasicInfoSectionV2,
  physicalExamination: PhysicalExaminationSectionV2,
  functionalAssessment: FunctionalSectionV2,
  provisionalDiagnosis: DiagnosisSectionV2,
  treatmentPlan: TreatmentPlanSectionV2,
  additionalNotes: NotesSectionV2,
};

export const ASSESSMENT_TITLE = "Admission Assessment";

function LastFilledFooter({ model }) {
  if (!model.showFooter || !model.lastUpdate) return null;
  return (
    <div className={styles.footer} data-part="filled-by">
      <InfoStrip
        variant="card"
        className={styles.subtleStrip}
        label="Last filled by"
        name={model.lastUpdate.name || "-"}
        role={model.role}
        items={[{ label: "Updated at", value: model.lastUpdate.at ? formatDateTime12(model.lastUpdate.at) : "-" }]}
      />
    </div>
  );
}

export default function TypedAssessmentPreviewV2() {
  const {
    hasAnyData,
    isEditable,
    patientDetails,
    assessmentData,
    assessments,
    isCustomModuleSection,
    renderCustomModuleComponent,
  } = useAssessmentsFormController();

  const sectionTitles = (assessments || []).map((item) => item?.title).filter(Boolean);

  if (!hasAnyData) {
    if (assessmentData?.loading) {
      return <LoadingSkeleton layout="document" sections={sectionTitles} label="Loading admission assessment" />;
    }
    return (
      <EmptyState
        icon={V2_ICONS.assessment}
        title="No admission assessment recorded"
        description="The assessment appears here once it is filled."
      />
    );
  }

  const filled = filledByModel(assessmentData);
  // Owner, 07-Dec-2026: "Created by" always leads (who first filled the assessment, and when);
  // the bottom strip says who changed it last.
  const createdBy = (
    <InfoStrip
      variant="card"
      className={styles.subtleStrip}
      label="Created by"
      name={filled.showFooter ? filled.created.name || "-" : filled.header.filledBy}
      role={filled.header.role}
      items={[
        {
          label: "Created at",
          value: filled.showFooter
            ? formatDateTime12(filled.created.at)
            : `${formatDate(filled.header.date)}, ${formatTime12(filled.header.time)}`,
        },
      ]}
    />
  );

  const renderSection = (item) => {
    if (isCustomModuleSection(item)) {
      return (
        <CustomModuleSectionV2
          key={item.id}
          section={item}
          renderCustomModuleComponent={renderCustomModuleComponent}
        />
      );
    }
    const View = SECTION_VIEWS[item?.id];
    if (!View) return null;
    return (
      <View
        key={item.id}
        sectionData={item}
        isEditable={isEditable}
        patientDetails={patientDetails}
      />
    );
  };

  return (
    <div className={styles.typed} data-part="typed-assessment" aria-label={ASSESSMENT_TITLE} role="region">
      {createdBy}
      <SectionStack divider="cards">{(assessments || []).map(renderSection)}</SectionStack>
      <LastFilledFooter model={filled} />
    </div>
  );
}
