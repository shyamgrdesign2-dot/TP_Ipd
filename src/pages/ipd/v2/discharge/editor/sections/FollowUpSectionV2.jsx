/**
 * Follow Up section of the v2 Discharge Summary editor.
 * Legacy (FollowUp.jsx): remote CollapsibleWrapper >
 *   one row per follow-up (redux followUps; the controller seeds the first row):
 *     "Follow-up"              antd Input (placeholder "e.g. 3 Days", numeric, "x" clear when
 *                              filled) + antd DatePicker (placeholder "YYYY MMM D") side by side,
 *                              the long date ("Monday, 8th December 2026") under them when a date
 *                              is set, and the quick options ("2 Days", "2 Weeks", "2 Months" or
 *                              the typed number) as text buttons while the row has options
 *     "Follow Up Doctor Name"  antd multi Select, placeholder "Select Follow Up Doctor", options
 *                              "Name (Speciality)" from the doctor filter, server search
 *     actions (editable only)  "+" on the first row (add), delete on every row when more than
 *                              one row exists (remove)
 *   Additional Notes: remote RichTextEditWrapper (Voice AI when ids resolve, erase).
 * v2: kit FormSection > a soft cluster per row (FieldGrid: interval, date, doctors) with the
 * quick options as outline Buttons and the long date as the field helper; Add and Remove are
 * ActionIcons (Remove is red). Every change goes through useFollowUpController with the SAME
 * arguments the antd controls produced (event for the interval, dayjs + "YYYY-MM-DD" string for
 * the date, values + antd-shaped options for the doctors). Doctor search still dispatches the
 * legacy fetchFilters({ field: "doctor", search }) while typing in the dropdown search box.
 * Additional Notes stays the remote editor (bridge) with the legacy props.
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { ActionIcon, DateField, PlusGlyph, Field, FieldGrid, MultiSelectField, TextField } from "../../../kit";
import useFollowUpController, { dateDisplayFormat } from "../../../../dischargeSummary/components/useFollowUpController";
import { fetchFilters } from "../../../../../../redux/ipd/inPatientsSlice";
import { defaultIcons as dischargeSummaryIcons } from "../../../../../../assets/images/indices";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { EDITOR_ICONS } from "../editorIcons";
import {
  LABELS,
  antdDateString,
  displayDateToDate,
  doctorDisplayOptions,
  doctorOptionsArg,
  followUpLongDate,
  toDayjs,
} from "../dischargeEditorV2Helpers";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import { RichTextEditWrapper } from "./remote";
import styles from "./FollowUpSectionV2.module.css";

export const DOCTOR_SEARCH_LABEL = "Search doctors";

/** Catches typing in the Dropdown's own search box (it portals, React events still bubble here). */
function SearchRelay({ label, onSearch, children }) {
  return (
    <div
      className={styles.relay}
      onChange={(event) => {
        const target = event.target;
        if (target && typeof target.getAttribute === "function" && target.getAttribute("aria-label") === label) {
          onSearch(target.value);
        }
      }}
    >
      {children}
    </div>
  );
}

export default function FollowUpSectionV2({ icon, ...props }) {
  const {
    isEditable,
    sectionData,
    dischargeSummaryData,
    doctorsList,
    dispatch,
    autoFillTextToAppendAdditionalNotes,
    setAutoFillTextToAppendAdditionalNotes,
    resolvedPatientId,
    resolvedAdmissionId,
    handleOthersChange,
    handleAddFollowUp,
    handleRemoveFollowUp,
    onChangeFollowUpInput,
    onDateChanged,
    onOptionPress,
    handleAIRecordingComplete,
    handleDoctorChange,
    handleClearFollowUpInput,
  } = useFollowUpController(props);

  const followUps = dischargeSummaryData?.followUps || [];
  const additionalNotesItem = sectionData?.children?.find((item) => item.id === "additionalNotes") || {
    title: "Additional Notes",
    id: "additionalNotes",
  };

  const renderRow = (followUp, index) => {
    const { id, followUpInput, date, doctor, dateOptions } = followUp;
    const selectedDoctorValues = (doctor || []).map((doc) => doc.name);
    const rowNumber = index + 1;
    return (
      <div key={id} className={styles.row} data-testid={`follow-up-row-${rowNumber}`}>
        <div className={styles.fields}>
          <FieldGrid columns={3}>
            <TextField
              label={LABELS.followUp}
              placeholder={LABELS.followUpPlaceholder}
              value={followUpInput}
              onChange={(_, event) => onChangeFollowUpInput(id, event)}
              inputProps={{
                inputMode: "numeric",
                action: followUpInput ? (
                  <ActionIcon icon={EDITOR_ICONS.clear} iconVariant="linear" label="Clear follow-up" theme="neutral" variant="ghost" onClick={() => handleClearFollowUpInput(id)} />
                ) : undefined,
              }}
            />
            <DateField
              label="Follow-up date"
              placeholder={LABELS.followUpDatePlaceholder}
              value={displayDateToDate(date, dateDisplayFormat)}
              helper={date ? followUpLongDate(date, dateDisplayFormat) : undefined}
              onChange={(next) => onDateChanged(id, toDayjs(next), antdDateString(next))}
            />
            <SearchRelay label={DOCTOR_SEARCH_LABEL} onSearch={(q) => dispatch(fetchFilters({ field: "doctor", search: q }))}>
              <MultiSelectField
                label={LABELS.followUpDoctor}
                placeholder={LABELS.followUpDoctorPlaceholder}
                options={doctorDisplayOptions(doctorsList, doctor)}
                value={selectedDoctorValues}
                onChange={(values) => handleDoctorChange(id, values, doctorOptionsArg(values, doctorsList))}
                dropdownProps={{ searchPlaceholder: DOCTOR_SEARCH_LABEL, clearable: true }}
              />
            </SearchRelay>
          </FieldGrid>
          {dateOptions && dateOptions.length > 0 ? (
            <div className={styles.options} role="group" aria-label={`Quick follow-up options, row ${rowNumber}`}>
              {dateOptions.map((option, i) => (
                <Button key={i} variant="outline" theme="neutral" size="sm" onClick={() => onOptionPress(id, option)}>
                  {option.label}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
        {isEditable ? (
          <div className={styles.actions}>
            {index === 0 ? <ActionIcon icon={EDITOR_ICONS.add} glyph={<PlusGlyph />} label="Add follow-up" onClick={handleAddFollowUp} /> : null}
            {dischargeSummaryData?.followUps?.length > 1 ? (
              <ActionIcon icon={EDITOR_ICONS.remove} label={`Remove follow-up ${rowNumber}`} theme="error" onClick={() => handleRemoveFollowUp(id)} />
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  const renderAdditionalNotes = (data) => {
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.additionalNotes)) return null;
    return (
      <RemoteEditorFrame key="additional-notes" kind="additional-notes">
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title || "Additional Notes"}
          width={isEditable ? "100%" : "fit-content"}
          icon={dischargeSummaryIcons[`${data?.id}Pc`] || dischargeSummaryIcons.additionalNotesPc}
          showAutoFill={false}
          containerClass={`${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
          opdDate="15 Jun 2025"
          showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={handleAIRecordingComplete}
          onChange={(next) => handleOthersChange(next, "additionalNotes")}
          initialValue={
            dischargeSummaryData?.additionalNotes
              ? dischargeSummaryData?.additionalNotes
              : [
                  {
                    type: "paragraph",
                    children: [{ text: "" }],
                  },
                ]
          }
          placeholder={data?.placeholder || "Enter follow-up instructions, medication adjustments, or other important notes"}
          onSave={() => {}}
          onErase={() => {
            setAutoFillTextToAppendAdditionalNotes(["clear"]);
          }}
          onTemplate={() => {}}
          newAutoFillTextToAppend={autoFillTextToAppendAdditionalNotes}
          setNewAutoFillTextToAppend={setAutoFillTextToAppendAdditionalNotes}
        />
      </RemoteEditorFrame>
    );
  };

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
      <SectionParts>
        {followUps.length ? (
          <Field key="rows" kind="group" full>
            <div className={styles.rows}>{followUps.map((followUp, index) => renderRow(followUp, index))}</div>
          </Field>
        ) : null}
        {renderAdditionalNotes(additionalNotesItem)}
      </SectionParts>
    </EditorSection>
  );
}
