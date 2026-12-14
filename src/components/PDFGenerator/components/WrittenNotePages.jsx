/**
 * Handwritten Write Form page images for PDF print.
 * Caps image height and keeps Filled By with the first scan so react-pdf
 * does not orphan a header bar onto a blank following page.
 */

import React from "react";
import { Image, StyleSheet, View } from "@react-pdf/renderer";
import FilledByCard from "./FilledByCard";

const isLoadableImageSrc = (src) =>
  typeof src === "string" && /^(https?:\/\/|data:image\/|blob:)/i.test(src);

const styles = StyleSheet.create({
  pageBlock: {
    marginBottom: 8,
  },
  image: {
    width: "100%",
    // A4 content area minus header / patient info / Filled By / margins.
    // Without a cap, full-width scans overflow and create an empty next page.
    maxHeight: 620,
    marginTop: 4,
    objectFit: "contain",
  },
});

/**
 * @returns {JSX.Element[]|null} one View per handwritten page
 */
export const renderWrittenNotePages = ({
  noteId,
  noteIndex = 0,
  filledBy,
  filledOn,
  pageUrls = [],
}) => {
  const urls = (pageUrls || []).filter(isLoadableImageSrc);
  if (!urls.length) return null;

  return urls.map((src, i) => (
    <View
      key={`${noteId || noteIndex}-written-${i}`}
      style={styles.pageBlock}
      wrap={false}
      break={i > 0 || noteIndex > 0}
    >
      {i === 0 ? (
        <FilledByCard filledBy={filledBy} filledOn={filledOn} />
      ) : null}
      <Image src={src} style={styles.image} />
    </View>
  ));
};

export default renderWrittenNotePages;
