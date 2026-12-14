/**
 * RichTextView: read-only clinical rich text (Slate JSON from the shared_ui editors) inside v2.
 *
 * Bridge (listed in legacyBridges.md): the remote shared_ui RichTextEditor via
 * createRemoteComponent, with EXACTLY the read-only props legacy previews pass
 * (consultantNotes/ConsultantNotesPreview.jsx:117). Rebuilding the Slate renderer would risk
 * formatting drift, so v2 only frames it: 14/22 body text, no toolbar, no border, "-" when empty.
 *
 * Props
 *   value      Slate JSON array (or HTML/plain string; strings render as a PreviewValue)
 *   label      string   accessible name of the region (optional)
 *   className
 */
import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { isEmptyRichText } from "../../../../utils/utils";
import { PreviewValue } from "./PreviewBits";
import styles from "./RichTextView.module.css";

const RichTextEditor = createRemoteComponent("RichTextEditor");

const noop = () => {};

export default function RichTextView({ value, label, className }) {
  if (typeof value === "string" || value == null) {
    return <PreviewValue className={className}>{value}</PreviewValue>;
  }
  if (Array.isArray(value) && isEmptyRichText(value)) {
    return <PreviewValue className={className}>{null}</PreviewValue>;
  }
  return (
    <div
      className={[styles.view, className].filter(Boolean).join(" ")}
      role={label ? "region" : undefined}
      aria-label={label || undefined}
      data-kit="rich-text-view"
    >
      <RichTextEditor
        showActionBtns={false}
        showAutoFill={false}
        showMagicPenGif={false}
        width={"100%"}
        showMicrophone={false}
        showToolbar={false}
        readOnly={true}
        className="rich-text-editor-container-readonly"
        initialValue={value}
        setNewAutoFillTextToAppend={noop}
      />
    </div>
  );
}
