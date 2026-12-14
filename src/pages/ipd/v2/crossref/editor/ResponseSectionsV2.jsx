/**
 * Consultant response sections of the v2 Cross Referral response form (legacy
 * CrossReferralConsultantNotes.jsx renderSections / renderRichTextEditorSection). Values and
 * handlers come from useCrossReferralConsultantNotesController through the parent:
 *
 *   clinicalAssessment, impression   legacy remote RichTextEditWrapper (bridge) in a FormSection;
 *                                    hidden when !isEditable and the form has no value (legacy)
 *   additionalRemarksAndFollowUp     one FormSection, children in legacy order:
 *     additionalRemarks              the remote editor in its "toolbar only" variant (microphone
 *                                    only with a patient and admission, as legacy)
 *     followUp                       DateField -> handleFollowUpChange(id, dayjs | null);
 *                                    value from normalizeFollowUpDate (legacy formats)
 * Remote props equal the legacy ones except the legacy section icon and read-only container
 * classes (the v2 frame draws the field instead).
 */
import React from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { DateField, FieldGrid, SectionStack } from "../../kit";
import { createRemoteComponent } from "../../../../../shared/remoteComponents";
import { defaultIcons } from "../../../../../assets/images/icons";
import { FOLLOW_UP_DISPLAY_FORMAT, normalizeFollowUpDate } from "../../../crossReferral/crossReferralFormHelpers";
import EditorSection, { RemoteEditorFrame } from "./EditorSection";
import { editorSectionIcon } from "./editorIcons";

dayjs.extend(customParseFormat);

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const emptyParagraph = () => [{ type: "paragraph", children: [{ text: "" }] }];

/** Legacy follow-up string -> Date for the DS DatePicker (null when empty / invalid). */
export function followUpToDate(value) {
  const normalized = normalizeFollowUpDate(value);
  if (!normalized) return null;
  const parsed = dayjs(normalized, FOLLOW_UP_DISPLAY_FORMAT);
  return parsed.isValid() ? parsed.toDate() : null;
}

/** The legacy remote editor with the legacy props of renderRichTextEditorSection. */
function ResponseEditor({ data, toolbarOnly, c }) {
  const { isEditable, patientDetails, initialValue, handleAIRecordingComplete, handleChange } = c;
  const hasPatient = isEditable && patientDetails?.details?.id && patientDetails?.admissionId;
  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      title={data?.title}
      width="100%"
      showAutoFill={false}
      showVoiceAI={hasPatient}
      showMicrophone={toolbarOnly ? hasPatient : true}
      voiceAiIcon={defaultIcons.voiceAiIcon}
      onVoiceAIRecordingComplete={(payload, callback) => handleAIRecordingComplete(data?.id, payload, callback)}
      containerClass=""
      onErase={() => handleChange(emptyParagraph(), data?.id)}
      onChange={(val) => handleChange(val, data?.id)}
      initialValue={initialValue?.[data?.id] ? initialValue?.[data?.id] : emptyParagraph()}
      placeholder={data?.placeholder}
    />
  );
}

/** Legacy guard of renderRichTextEditorSection. */
const isHidden = (data, c) => !c.isEditable && !c.crossReferralFormDetails?.[data?.id];

export function RichTextResponseSectionV2({ data, c }) {
  if (isHidden(data, c)) return null;
  return (
    <EditorSection id={data?.id} title={data?.title} icon={editorSectionIcon(data)}>
      <RemoteEditorFrame>
        <ResponseEditor data={data} c={c} />
      </RemoteEditorFrame>
    </EditorSection>
  );
}

export function RemarksFollowUpSectionV2({ data, c }) {
  const parts = (data?.children || [])
    .map((child) => {
      switch (child?.id) {
        case "additionalRemarks":
          if (isHidden(child, c)) return null;
          return (
            <RemoteEditorFrame key={child.id} hideTitle={false}>
              <ResponseEditor data={child} toolbarOnly c={c} />
            </RemoteEditorFrame>
          );
        case "followUp":
          return (
            <FieldGrid key={child.id} columns={3}>
              <DateField
                label={child?.title}
                placeholder="dd/mm/yyyy"
                value={followUpToDate(c.initialValue?.[child?.id])}
                onChange={(date) => c.handleFollowUpChange(child?.id, date ? dayjs(date) : null)}
              />
            </FieldGrid>
          );
        default:
          return null;
      }
    })
    .filter(Boolean);
  return (
    <EditorSection id={data?.id} title={data?.title} icon={editorSectionIcon(data)}>
      <SectionStack divider="dashed">{parts}</SectionStack>
    </EditorSection>
  );
}
