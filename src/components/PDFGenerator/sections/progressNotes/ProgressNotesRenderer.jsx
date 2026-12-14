/**
 * Progress Notes Renderer
 */

import React from "react";
import { View } from "@react-pdf/renderer";
import { StyleSheet } from "@react-pdf/renderer";
import SectionTitle from "../SectionTitle";
import { renderSimpleText, renderListItem } from "../ListViewRenderer";
import { getAllVisibleSections, getSortedSections } from "../../utils/pdfUtils";
import ProgressNoteEntry from "./components/ProgressNoteEntry";
import PatientInfo from "./components/PatientInfo";
import AttendingPhysician from "./components/AttendingPhysician";
import ProgressNotesSummary from "./components/ProgressNotesSummary";
import { renderRichText as renderRichTextUtil } from "../../utils/richTextRenderer";
import Vitals from "../../components/Vitals";
import FilledByCard from "../../components/FilledByCard";
import SlateToPdf from "../../components/SlateToPdf";
import { renderGeneralExamination } from "../discharge/components/PhysicalExamination";
import { isValidMongoId, isEmptyRichText } from "../../../../utils/utils";
import CustomModuleRenderer from "../../components/CustomModuleRenderer";
import { Text } from "../../components/MultilingualText";
import { renderWrittenNotePages } from "../../components/WrittenNotePages";
import { renderDigitizedDynamicSections } from "../../components/DigitizedDynamicSections";

/** Same rule as prod pdfUtils.isLoadableImageSrc — kept local for ipd-dev. */
const isLoadableImageSrc = (src) =>
  typeof src === "string" && /^(https?:\/\/|data:image\/|blob:)/i.test(src);

const styles = StyleSheet.create({
  sectionContainer: {
    marginBottom: 20,
  },

  dateHeader: {
    fontWeight: 700,
    color: "#000000",
    marginBottom: 12,
    marginTop: 8,
  },

  noteCard: {
    // border: "1px solid #E0E0E0",
    // borderRadius: 8,
    // marginBottom: 16,
    // backgroundColor: "#FFFFFF",
  },

  cardHeader: {
    backgroundColor: "#F1F1F5",
    padding: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  timeInfo: {
    fontWeight: 700,
    color: "#333333",
  },

  doctorInfo: {
    fontWeight: 450,
    color: "#666666",
  },

  cardContent: {
    padding: 12,
    // borderTop: "1px solid #E0E0E0",
  },

  sectionTitle: {
    fontWeight: 700,
    color: "#000000",
    marginBottom: 4,
    marginTop: 8,
  },

  sectionContent: {
    color: "#000000",
    marginLeft: 8,
    lineHeight: 1.4,
  },

  bulletPoint: {
    color: "#333333",
    marginLeft: 4,
  },

  // Subsection container
  subsectionContainer: {
    paddingVertical: 6,
    paddingHorizontal: 0,
  },

  // Content container
  contentContainer: {
    gap: 4,
  },

  // Subsection title
  subsectionTitle: {
    color: "#171725",
    fontWeight: 600,
    lineHeight: 1.8,
    textTransform: "capitalize",
    marginBottom: 4,
  },

  // Bullet list container
  bulletList: {
    paddingLeft: 15,
  },
});

/**
 * Render rich text with title
 */
const renderRichText = (data, title) => {
  if (!data) return null;
  const nodes = Array.isArray(data) ? data : [data];
  if (!nodes.length || isEmptyRichText(nodes)) return null;

  // Custom styles for SlateToPdf to match existing styling
  const customStyles = {
    text: {
      color: "#454551",
      lineHeight: 1.8,
    },
    paragraph: {
      marginBottom: 0,
    },
    bulletList: {
      paddingLeft: 0,
    },
    numberedList: {
      paddingLeft: 0,
    },
    bulletItem: {
      flexDirection: "row",
      marginBottom: 0,
    },
    numberedItem: {
      flexDirection: "row",
      marginBottom: 0,
    },
    bulletSymbol: {
      width: 12,
      color: "#454551",
      fontWeight: 400,
      lineHeight: 1.8,
    },
    numberedSymbol: {
      width: 15,
      color: "#454551",
      fontWeight: 400,
      lineHeight: 1.8,
    },
    bulletText: {
      flex: 1,
      color: "#454551",
      fontWeight: 400,
      lineHeight: 1.8,
      textTransform: "capitalize",
    },
    numberedText: {
      flex: 1,
      color: "#454551",
      fontWeight: 400,
      lineHeight: 1.8,
      textTransform: "capitalize",
    },
  };

  return (
    <View style={styles.subsectionContainer}>
      <View style={styles.contentContainer}>
        <Text style={[styles.subsectionTitle]}>{title}:</Text>
        <View style={styles.bulletList}>
          <SlateToPdf nodes={nodes} customStyles={customStyles} />
        </View>
      </View>
    </View>
  );
};

// Time-of-day print order: Morning → Afternoon → Evening → Night
const TIME_PERIOD_RANK = { morning: 0, afternoon: 1, evening: 2, night: 3 };

const getNoteDateKey = (note) => {
  const raw = note?.progressNotes?.date || note?.date;
  if (!raw) return "";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(parsed.getDate()).padStart(2, "0")}`;
  }
  return typeof raw === "string" ? raw.split("T")[0] : "";
};

const getNotePeriodRank = (note) => {
  const period = note?.progressNotes?.period || note?.period;
  const rank = TIME_PERIOD_RANK[String(period || "").trim().toLowerCase()];
  return rank !== undefined ? rank : Object.keys(TIME_PERIOD_RANK).length;
};

// Minutes since midnight of the note's selected time (00:01 AM → 11:59 PM)
const getNoteTimeOfDay = (note) => {
  const raw = note?.progressNotes?.time || note?.time;
  if (!raw) return Number.MAX_SAFE_INTEGER;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return Number.MAX_SAFE_INTEGER;
  return parsed.getHours() * 60 + parsed.getMinutes();
};

/**
 * Sort notes chronologically: by date ascending (oldest day first), then by
 * the selected time of day within each date (period Morning → Afternoon →
 * Evening → Night, then selected time). Notes without a date go last.
 */
const sortNotesByTimePeriod = (notes) => {
  return [...notes].sort((a, b) => {
    const dateA = getNoteDateKey(a);
    const dateB = getNoteDateKey(b);
    if (dateA !== dateB) {
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateA < dateB ? -1 : 1;
    }
    const periodDiff = getNotePeriodRank(a) - getNotePeriodRank(b);
    if (periodDiff !== 0) return periodDiff;
    return getNoteTimeOfDay(a) - getNoteTimeOfDay(b);
  });
};

/**
 * Main Progress Notes Renderer
 * @param {Object} data - Progress notes data
 * @param {Object} formatSettings - Format settings
 * @returns {Array} Array of section components
 */
export const renderProgressNotes = (data, formatSettings) => {
  if (!data || !formatSettings || !data?.progressNotes) return [];

  // Check if data is an array (multiple consultant notes) or single object
  const progressNotesArray = sortNotesByTimePeriod(
    Array.isArray(data?.progressNotes)
      ? data?.progressNotes
      : [data?.progressNotes]
  );

  // Get sorted sections
  const sortedSections = getAllVisibleSections(formatSettings);

  // Render all notes; written scans use flatMap so each page is its own block.
  const allSections = progressNotesArray.flatMap((note, noteIndex) => {
    const progressNotesData = note?.progressNotes || note;

    // Written: Filled By + capped page images (avoids orphan blank PDF pages).
    if (
      progressNotesData?.isWritten &&
      Array.isArray(progressNotesData.writtenPageUrls) &&
      progressNotesData.writtenPageUrls.some(isLoadableImageSrc)
    ) {
      return (
        renderWrittenNotePages({
          noteId: note._id,
          noteIndex,
          filledBy: note.createdByName,
          filledOn: progressNotesData.date,
          pageUrls: progressNotesData.writtenPageUrls,
        }) || []
      );
    }

    // Digitized write form: print every filled reviewed field. Typed notes
    // stay on the format-settings sections below.
    if (progressNotesData?.isDigitized) {
      const dynamic = renderDigitizedDynamicSections(
        progressNotesData,
        `pn-${note._id || noteIndex}`
      );
      return [
        <View key={note._id || noteIndex}>
          <FilledByCard
            filledBy={note.createdByName}
            filledOn={note.createdAt || progressNotesData.date}
          />
          {dynamic}
        </View>,
      ];
    }

    // Map section keys to render functions (using new array format IDs)
    const sectionRenderers = {
      chiefComplaint: () =>
        renderRichText(progressNotesData.chiefComplaint, "Chief Complaint"),
      findings: () =>
        renderRichText(
          progressNotesData.findings,

          "Findings"
        ),
      vitals: () => <Vitals vitals={progressNotesData.vitals} title="Vitals" />,
      examinations: () =>
        renderGeneralExamination(progressNotesData.examination, {
          label: "Examination",
        }),
      additionalRemarks: () =>
        renderRichText(
          progressNotesData.additionalRemarks,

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
              data={progressNotesData?.customModules}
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
        <FilledByCard filledBy={note.createdByName} filledOn={note?.progressNotes?.date} />
        {/* Content */}
        {noteSections}
      </View>,
    ];
  });

  return allSections;
};
