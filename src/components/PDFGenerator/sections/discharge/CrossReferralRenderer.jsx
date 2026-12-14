/**
 * Discharge Summary Renderer
 */

import React from "react";
import { View, StyleSheet } from "@react-pdf/renderer";
import { getAllVisibleSections } from "../../utils/pdfUtils";
import FilledByCard from "../../components/FilledByCard";
import ReferralInformation from "./components/ReferralInformation";
import SectionTitle from "../SectionTitle";
import RichTextPrintRendererSection from "./components/RichTextPrintRendererSection";
import { isValidMongoId } from "../../../../utils/utils";
import CustomModuleRenderer from "../../components/CustomModuleRenderer";
import { Text } from "../../components/MultilingualText";
import { renderWrittenNotePages } from "../../components/WrittenNotePages";
import { renderDigitizedDynamicSections } from "../../components/DigitizedDynamicSections";

const isLoadableImageSrc = (src) =>
  typeof src === "string" &&
  (src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("data:") ||
    src.startsWith("blob:"));

const styles = StyleSheet.create({
  sectionContainer: {
    marginBottom: 12,
  },
});

const renderReferralInformation = (data, formatSettings, status) => {
  return (
    <ReferralInformation
      title="Referral Information"
      data={data}
      formatSettings={formatSettings}
      status={status}
    />
  );
};

/** Typed CR stores an array; digitize/print mapping may yield a single object. */
const asConsultantNotesList = (data) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") return [data];
  return [];
};

const renderConsultantNotes = (data, formatSettings) => {
  const notes = asConsultantNotesList(data);
  if (!notes.length) return null;

  return (
    <View style={styles.sectionContainer}>
      {notes.map((consultantNote, consultantNoteIndex) => {
        if (
          !consultantNote ||
          typeof consultantNote !== "object" ||
          Object.keys(consultantNote).length === 0
        ) {
          return null;
        }
        return (
          <View key={consultantNoteIndex}>
            <SectionTitle
              title={`Consultant Notes ${
                notes.length > 1 ? consultantNoteIndex + 1 : ""
              }`}
            />
            <RichTextPrintRendererSection
              data={{ consultantNotes: consultantNote || [] }}
              formatSettings={formatSettings || null}
              id="consultantNotes"
            />
          </View>
        );
      })}
    </View>
  );
};

export const renderCrossReferral = (data, formatSettings) => {
  const sortedSections = getAllVisibleSections(formatSettings || null);
  if (!data || !formatSettings) return [];

  const noteList = Array.isArray(data) ? data : [data];
  const allSections = noteList.flatMap((note, noteIndex) => {
    const crossReferralData = note?.crossReferral || {};
    if (
      crossReferralData?.isWritten &&
      Array.isArray(crossReferralData.writtenPageUrls) &&
      crossReferralData.writtenPageUrls.some(isLoadableImageSrc)
    ) {
      return (
        renderWrittenNotePages({
          noteId: note._id,
          noteIndex,
          filledBy: note.createdByName,
          filledOn: crossReferralData.date || note.createdAt,
          pageUrls: crossReferralData.writtenPageUrls,
        }) || []
      );
    }

    if (crossReferralData?.isDigitized) {
      const dynamic = renderDigitizedDynamicSections(
        crossReferralData,
        `cr-${note._id || noteIndex}`
      );
      return [
        <View key={note._id || noteIndex}>
          <FilledByCard
            filledBy={note.createdByName}
            filledOn={note.createdAt || crossReferralData.date}
          />
          {dynamic}
        </View>,
      ];
    }

    const status = note?.status;
    const sectionRenderers = {
      referralInformation: () =>
        renderReferralInformation(
          crossReferralData?.referralInformation,
          formatSettings,
          status
        ),
      consultantNotes: () =>
        renderConsultantNotes(
          crossReferralData?.consultantNotes,
          formatSettings
        ),
    };

    // Render sections in order
    const sections = sortedSections
      .map((section) => {
        const renderer = sectionRenderers[section.id];
        if (section.isCustom || isValidMongoId(section.id)) {
          return (
            <CustomModuleRenderer
              section={section}
              data={note?.crossReferral?.customModules}
            />
          );
        }
        if (renderer) {
          return renderer();
        }
        return <Text>{""}</Text>;
      })
      .filter(Boolean);

    return [
      <View key={note._id || noteIndex}>
        <FilledByCard filledBy={note.createdByName} filledOn={note.createdAt} />
        {/* Content */}
        {sections}
      </View>,
    ];
  });
  return allSections;
};
