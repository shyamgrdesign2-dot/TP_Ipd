import Vitals from "../../components/Vitals";
import MedicationTable from "../../components/MedicationTable";
import LabInvestigationTable from "../../components/LabInvestigationTable";
import { getAllVisibleSections, renderRichText } from "../../utils/pdfUtils";
import { View } from "@react-pdf/renderer";
import FilledByCard from "../../components/FilledByCard";
import { renderGeneralExamination } from "../discharge/components/PhysicalExamination";
import { isValidMongoId } from "../../../../utils/utils";
import CustomModuleRenderer from "../../components/CustomModuleRenderer";
import { renderWrittenNotePages } from "../../components/WrittenNotePages";
import { renderDigitizedDynamicSections } from "../../components/DigitizedDynamicSections";
import { Text } from "../../components/MultilingualText";

const isLoadableImageSrc = (src) =>
  typeof src === "string" && /^(https?:\/\/|data:image\/|blob:)/i.test(src);

const FLUID_LABELS = {
  fluidInput: "Fluid Input",
  fluidOutput: "Fluid Output",
  balance: "Balance",
};

const renderFluidBalance = (fluid) => {
  if (!fluid || typeof fluid !== "object" || Array.isArray(fluid)) return null;
  const rows = Object.entries(fluid).filter(([key, value]) => {
    if (!key || key.startsWith("_") || key.endsWith("__unit")) return false;
    return value != null && String(value).trim() !== "";
  });
  if (!rows.length) return null;
  const line = rows
    .map(([key, value]) => {
      const label = FLUID_LABELS[key] || key;
      return `${label}: ${value}`;
    })
    .join(" | ");
  return (
    <View style={{ paddingVertical: 6 }}>
      <Text style={{ fontWeight: 600, color: "#171725" }}>Fluid Balance</Text>
      <Text style={{ color: "#454551", marginTop: 2 }}>{`• ${line}`}</Text>
    </View>
  );
};

export const renderConsultantNotes = (
  data,
  formatSettings,
  frequencyList,
  timingList,
  fontSize
) => {
  if (!data || !formatSettings) return [];

  // Check if data is an array (multiple consultant notes) or single object
  const consultantNotesArray = Array.isArray(data) ? data : [data];

  // Get sorted sections
  const sortedSections = getAllVisibleSections(formatSettings);

  // Written scans use flatMap so each page is its own capped block.
  const allSections = consultantNotesArray.flatMap((note, noteIndex) => {
    const consultationData = note?.consultationNotes || note;

    if (
      consultationData?.isWritten &&
      Array.isArray(consultationData.writtenPageUrls) &&
      consultationData.writtenPageUrls.some(isLoadableImageSrc)
    ) {
      return (
        renderWrittenNotePages({
          noteId: note._id,
          noteIndex,
          filledBy: note.createdByName,
          filledOn: consultationData.date || note.createdAt,
          pageUrls: consultationData.writtenPageUrls,
        }) || []
      );
    }

    // Digitized write form: print every reviewed field. Typed notes stay on
    // the format-settings sections below, including fluid balance.
    if (consultationData?.isDigitized) {
      const dynamic = renderDigitizedDynamicSections(
        consultationData,
        `cn-${note._id || noteIndex}`
      );
      return [
        <View key={note._id || noteIndex}>
          <FilledByCard
            filledBy={note.createdByName}
            filledOn={note.createdAt || consultationData.date}
          />
          {dynamic}
        </View>,
      ];
    }

    // Map section keys to render functions (using new array format IDs)
    const sectionRenderers = {
      clinicalAssessmentPlan: () =>
        renderRichText(
          consultationData.clinicalAssessmentPlan,
          "Clinical Assessment & Plan"
        ),
      vitals: () => <Vitals vitals={consultationData.vitals} title="Vitals" />,
      examinations: () =>
        renderGeneralExamination(consultationData.examination, {
          label: "Examination",
        }),
      fluidBalance: () => renderFluidBalance(consultationData.fluidBalance),
      medication: () => (
        <MedicationTable
          medications={
            consultationData.medication || consultationData.currentMedication
          }
          title="Medication (Rx)"
          frequencyList={frequencyList}
          timingList={timingList}
          fontSize={fontSize}
        />
      ),
      labInvestigation: () => (
        <LabInvestigationTable
          investigations={consultationData.labInvestigation}
          title="Lab Investigation"
        />
      ),
      additionalRemarks: () =>
        renderRichText(
          consultationData.additionalRemarks,
          "Additional Remarks"
        ),
    };

    // Render sections in order for this note
    const noteSections = sortedSections
      .map((section) => {
        const renderer = sectionRenderers[section.key];

        if (section.isCustom || isValidMongoId(section.id)) {
          return (
            <CustomModuleRenderer
              section={section}
              data={consultationData?.customModules}
            />
          );
        }
        if (renderer) {
          return renderer();
        }
        // Skip unknown visible sections — empty Text stubs inflate blank pages.
        return null;
      })
      .filter(Boolean);

    return [
      <View key={note._id || noteIndex}>
        <FilledByCard filledBy={note.createdByName} filledOn={note.createdAt} />
        {/* Content */}
        {noteSections}
      </View>,
    ];
  });

  return allSections;
};
