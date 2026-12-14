/**
 * Discharge Summary Renderer
 */

import React from "react";
import { Image, View } from "@react-pdf/renderer";
import { StyleSheet } from "@react-pdf/renderer";
import SectionTitle from "../SectionTitle";
import DiagnosisAndSurgery from "./components/DiagnosisAndSurgery";
import PatientHistory from "./components/PatientHistory";
import PhysicalExamination from "./components/PhysicalExamination";
import FunctionalAssessment from "./components/FunctionalAssessment";
import { renderSimpleText } from "../ListViewRenderer";
import { getAllVisibleSections } from "../../utils/pdfUtils";
import RichTextPrintRendererSection from "./components/RichTextPrintRendererSection";
import { isValidMongoId } from "../../../../utils/utils";
import CustomModuleRenderer from "../../components/CustomModuleRenderer";
import { renderWrittenNotePages } from "../../components/WrittenNotePages";
import { Text } from "../../components/MultilingualText";
import { assessmentDigitalSections } from "../../../../utils/assessmentDigitalSections";

const isLoadableImageSrc = (src) =>
  typeof src === "string" && /^(https?:\/\/|data:image\/|blob:)/i.test(src);

const styles = StyleSheet.create({
  sectionContainer: {
    marginBottom: 12,
  },

  subsectionContainer: {
    marginBottom: 10,
  },

  subsectionTitle: {
    fontWeight: 700,
    color: "#000000",
    marginBottom: 6,
    marginTop: 8,
  },
});

/**
 * Primary Consultant Section (Admitting Consultant)
 */
const renderPrimaryConsultant = (data) => {
  if (!data?.patientInformation?.primaryConsultant) return null;

  const { primaryConsultant } = data.patientInformation;
  const consultantText = `${primaryConsultant.name} (${primaryConsultant.speciality})`;

  return (
    <View style={styles.sectionContainer}>
      <SectionTitle title="Admitting Consultant" />
      <View style={{ padding: "6px 0px" }}>
        {renderSimpleText(consultantText)}
      </View>
    </View>
  );
};

/**
 * Diagnosis and Surgery Section
 */
const renderDiagnosisAndSurgery = (data, formatSettings) => {
  return (
    <DiagnosisAndSurgery
      title="Provisional Diagnosis"
      data={data}
      formatSettings={formatSettings}
      isAssessment={true}
    />
  );
};

/**
 * Basic Information Section
 */
const renderBasicInfo = (
  data,
  formatSettings,
  frequencyList,
  timingList,
  fontSize
) => {
  return (
    <PatientHistory
      data={data}
      formatSettings={formatSettings}
      isAssessment={true}
      // title="Basic Info"
      frequencyList={frequencyList}
      timingList={timingList}
      fontSize={fontSize}
    />
  );
};

/**
 * Physical Examination Section
 */
const renderPhysicalExamination = (data, formatSettings) => {
  return (
    <PhysicalExamination
      data={data}
      isAssessment={true}
      formatSettings={formatSettings}
      // title="Physical Examination"
    />
  );
};

/**
 * Functional Assessment Section
 */
const renderFunctionalAssessment = (data, formatSettings) => {
  return (
    <FunctionalAssessment
      isAssessment={true}
      data={data}
      formatSettings={formatSettings}
      // title="Functional Assessment"
    />
  );
};

const renderTreatmentPlan = (data, formatSettings) => {
  return (
    <RichTextPrintRendererSection
      data={data}
      formatSettings={formatSettings}
      id="treatmentPlan"
      // title="Treatment Plan"
    />
  );
};

const renderDigitizedLines = (items) => {
  const lines = items || [];
  const text = lines
    .filter((item) => item.text)
    .map((item) => `${item.label}: ${item.text}`)
    .join(" | ");
  const images = lines.filter((item) => item.image);
  return (
    <View>
      {text ? <Text>{text}</Text> : null}
      {images.map((item) => (
        <View key={item.key} style={{ marginTop: 4, marginBottom: 4 }}>
          <Text style={{ fontWeight: 600 }}>{item.label}</Text>
          <Image
            src={item.image}
            style={{ maxWidth: 180, maxHeight: 90, marginTop: 4 }}
          />
        </View>
      ))}
    </View>
  );
};

const renderDigitizedAssessment = (data) => {
  const { dateTime, sections } = assessmentDigitalSections(data);

  return (
    <View>
      {dateTime.length > 0 && (
        <View style={styles.sectionContainer}>
          {renderDigitizedLines(dateTime)}
        </View>
      )}
      {sections.map((section) => (
        <View key={section.id} style={styles.sectionContainer}>
          <SectionTitle title={section.title} />
          {(section.groups || [{ id: section.id, title: null, lines: section.lines }]).map(
            (group) => (
              <View key={group.id} style={{ padding: "4px 0" }}>
                {group.title ? (
                  <Text style={styles.subsectionTitle}>{group.title}</Text>
                ) : null}
                {renderDigitizedLines(group.lines || [])}
              </View>
            )
          )}
        </View>
      ))}
    </View>
  );
};

const renderAdditionalNotes = (data, formatSettings) => {
  return (
    <RichTextPrintRendererSection
      data={data}
      formatSettings={formatSettings}
      id="additionalNotes"
      // title="Additional Notes"
    />
  );
};

/**
 * Main Discharge Summary Renderer
 * @param {Object} data - Discharge summary data
 * @param {Object} formatSettings - Format settings
 * @returns {Array} Array of section components
 */
export const renderAdmissionAssessment = (
  data,
  formatSettings,
  frequencyList,
  timingList,
  fontSize
) => {
  const sortedSections = getAllVisibleSections(formatSettings || null);

  if (!data || !formatSettings) return [];

  // Digitized note: print every filled value, in the typed section order.
  // Typed assessments keep the format-settings path below.
  if (data.isDigitized) {
    return renderDigitizedAssessment(data);
  }

  // Write Form: handwritten page image(s) under Filled By.
  if (
    data?.isWritten &&
    Array.isArray(data.writtenPageUrls) &&
    data.writtenPageUrls.some(isLoadableImageSrc)
  ) {
    return (
      renderWrittenNotePages({
        noteId: data._id || "assessment",
        noteIndex: 0,
        filledBy: data.createdByName,
        filledOn: data.date || data.time,
        pageUrls: data.writtenPageUrls,
      }) || []
    );
  }

  // Map section keys to render functions (using new array format IDs)
  const sectionRenderers = {
    admittingConsultant: () => renderPrimaryConsultant(data, formatSettings),
    provisional: () =>
      renderDiagnosisAndSurgery(
        { diagnosisAndSurgery: data },

        formatSettings
      ),
    treatmentPlan: () => renderTreatmentPlan(data, formatSettings),
    additionalNotes: () => renderAdditionalNotes(data, formatSettings),
    basicInfo: () =>
      renderBasicInfo(
        data,
        formatSettings,
        frequencyList,
        timingList,
        fontSize
      ),
    physicalExamination: () => renderPhysicalExamination(data, formatSettings),
    functionalAssessment: () =>
      renderFunctionalAssessment(data, formatSettings),
    // Backward compatibility with old keys
    primaryConsultant: () => renderPrimaryConsultant(data, formatSettings),
    // dignosisAndSurgery: () => renderDiagnosisAndSurgery(data, formatSettings),
  };

  // Render sections in order
  const sections = sortedSections
    .map((section) => {
      const renderer = sectionRenderers[section.id];
      if (section.isCustom || isValidMongoId(section.id)) {
        return <CustomModuleRenderer section={section} data={data?.customModules} />;
      }
      if (renderer) {
        return renderer();
      }
      return null;
    })
    .filter(Boolean);

  return sections;
};
