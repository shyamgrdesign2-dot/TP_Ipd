/**
 * Referral Information section of the v2 Cross Referral request form. Behaviour comes from
 * useReferralInformationController (shared with legacy ReferralInformation.jsx): redux reads, the
 * doctor / department lookups, the admitting-doctor prefill of "Informed By", Voice AI for the
 * reason, and every change handler. Option lists come from crossReferralFormHelpers (the same
 * keys legacy parsed into the payload). This file is presentation only.
 *
 * Layout (legacy rows, regrouped; field order inside each group follows sectionData.children):
 *   group 1  FieldGrid: Referring Department | Referring To (disabled until a department is
 *            picked in this session, as legacy) | Referral Date
 *   group 2  Reason for Referral: the legacy remote rich text editor (bridge), full width
 *   group 3  SubGroup "Relatives Informed Regarding Cross Reference": Informed By (doctor search)
 *            | Informed To (relation) | Informed On Date | Informed On Time
 * Groups are separated by dashed dividers (SPEC.md 3): one card, no inner boxes.
 * Collapse: legacy CollapsibleWrapper collapsible={isEditable} defaultOpen -> the FormSection
 * collapse toggle under the same condition, open by default.
 * Kit values are converted to the legacy shapes in this glue only: Date -> dayjs for the date
 * handlers, "HH:mm" -> dayjs for the time handler, Clear -> undefined for the select handlers.
 */
import React from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { DateField, Field, FieldGrid, SectionStack, SubGroup, TimeField } from "../../kit";
import { createRemoteComponent } from "../../../../../shared/remoteComponents";
import { defaultIcons } from "../../../../../assets/images/icons";
import useReferralInformationController from "../../../crossReferral/useReferralInformationController";
import {
  getDepartmentOptions,
  getDoctorOptions,
  getRelativeOptions,
  INFORMED_TIME_FORMAT,
  normalizeReferralDate,
  REFERRAL_DATE_DISPLAY_FORMAT,
} from "../../../crossReferral/crossReferralFormHelpers";
import EditorSection, { RemoteEditorFrame } from "./EditorSection";
import LegacySelectField from "./LegacySelectField";
import { editorSectionIcon } from "./editorIcons";

dayjs.extend(customParseFormat);

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const FIRST_ROW_FIELDS = ["referringDepartment", "referringTo", "referralDate"];
const SECOND_ROW_FIELDS = ["relativesInformed"];
const FULL_WIDTH_FIELDS = ["reasonForReferral"];

/** Legacy "D MMM YYYY" string -> Date for the DS DatePicker (null when empty / invalid). */
export function legacyDateToDate(value) {
  if (!value) return null;
  const parsed = dayjs(value, REFERRAL_DATE_DISPLAY_FORMAT);
  return parsed.isValid() ? parsed.toDate() : null;
}

/** Legacy "h:mm A" string -> "HH:mm" for the DS time picker (null when empty / invalid). */
export function legacyTimeToHHmm(value) {
  if (!value) return null;
  const parsed = dayjs(value, INFORMED_TIME_FORMAT);
  return parsed.isValid() ? parsed.format("HH:mm") : null;
}

/** DS time pick "HH:mm" -> the dayjs the legacy TimePicker handed to the handler. */
export const hhmmToDayjs = (hhmm) => (hhmm ? dayjs(hhmm, "HH:mm") : null);

/** DS date pick (Date | null) -> the dayjs the legacy DatePicker handed to the handler. */
export const dateToDayjs = (date) => (date ? dayjs(date) : null);

export default function ReferralInformationSectionV2(props) {
  const {
    isEditable,
    sectionData,
    patientDetails,
    departmentRolesData,
    doctorsList,
    initialValue,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    selectedDepartment,
    admittingDoctorId,
    handleAIRecordingComplete,
    handleInformedToChange,
    handleReferringToChange,
    handleInformedBySearch,
    handleInformedByChange,
    handleReferringDepartmentChange,
    handleInformedTimeChange,
    handleDateChange,
    handleReasonChange,
    handleReasonErase,
  } = useReferralInformationController(props);

  const renderField = (field) => {
    if (!field?.enabled) return null;
    switch (field.id) {
      case "referringDepartment":
        return (
          <LegacySelectField
            key={field.id}
            testId="cr-field-referringDepartment"
            label={field.title}
            placeholder={field.placeholder}
            options={getDepartmentOptions(departmentRolesData)}
            value={initialValue?.referringDepartment || undefined}
            onChange={handleReferringDepartmentChange}
          />
        );
      case "referringTo":
        return (
          <LegacySelectField
            key={field.id}
            testId="cr-field-referringTo"
            label={field.title}
            placeholder={selectedDepartment ? field?.placeholder : "Select Department"}
            options={getDoctorOptions({ role: field, selectedDepartment, admittingDoctorId, doctorsList })}
            value={initialValue?.referringTo?.name || undefined}
            onChange={handleReferringToChange}
            disabled={!selectedDepartment}
          />
        );
      case "informedBy":
        return (
          <LegacySelectField
            key={field.id}
            testId="cr-field-informedBy"
            label={field.title}
            placeholder={field?.placeholder || "Select Doctor"}
            options={getDoctorOptions({ role: field, selectedDepartment, admittingDoctorId, doctorsList })}
            value={initialValue?.relativesInformed?.informedByDoctor?.name || undefined}
            onChange={handleInformedByChange}
            onSearch={handleInformedBySearch}
          />
        );
      case "informedTo":
        return (
          <LegacySelectField
            key={field.id}
            testId="cr-field-informedTo"
            label={field.title}
            placeholder={field?.placeholder || "Select Informed to"}
            options={getRelativeOptions()}
            value={initialValue?.relativesInformed?.informedTo || undefined}
            onChange={handleInformedToChange}
          />
        );
      case "referralDate":
        return (
          <DateField
            key={field.id}
            label={field.title}
            placeholder={field.placeholder}
            value={legacyDateToDate(normalizeReferralDate(initialValue?.[field.id]))}
            onChange={(date) => handleDateChange(field, dateToDayjs(date))}
          />
        );
      case "informedOnDate":
        return (
          <DateField
            key={field.id}
            label={field.title}
            placeholder={field.placeholder}
            value={legacyDateToDate(initialValue?.relativesInformed?.informedOnDate)}
            onChange={(date) => handleDateChange(field, dateToDayjs(date))}
          />
        );
      case "informedOnTime":
        return (
          <TimeField
            key={field.id}
            label={field.title}
            placeholder={field.placeholder}
            value={legacyTimeToHHmm(initialValue?.relativesInformed?.informedOnTime)}
            onChange={(hhmm) => handleInformedTimeChange(hhmmToDayjs(hhmm))}
          />
        );
      case "reasonForReferral":
        if (!isEditable && !initialValue?.diagnosis) return null;
        return (
          <Field key={field.id} label={field.title} full kind="picker-field">
            <RemoteEditorFrame>
              <RichTextEditWrapper
                readOnly={!isEditable}
                showToolbar={isEditable}
                showActionBtns={isEditable}
                showVoiceAI={isEditable && patientDetails?.details?.id && patientDetails?.admissionId}
                showMicrophone={true}
                voiceAiIcon={defaultIcons.voiceAiIcon}
                onVoiceAIRecordingComplete={handleAIRecordingComplete}
                title={field?.title}
                width="100%"
                showAutoFill={false}
                containerClass=""
                opdDate="11 Sep 2025"
                onChange={handleReasonChange}
                initialValue={
                  initialValue?.reasonForReferral ? initialValue?.reasonForReferral : [{ type: "paragraph", children: [{ text: "" }] }]
                }
                placeholder={field?.placeholder}
                onSave={() => {}}
                onErase={handleReasonErase}
                onTemplate={() => {}}
                newAutoFillTextToAppend={autoFillTextToAppend}
                setNewAutoFillTextToAppend={setAutoFillTextToAppend}
              />
            </RemoteEditorFrame>
          </Field>
        );
      default:
        return null;
    }
  };

  const children = sectionData?.children || [];
  const firstRow = children.filter((field) => field.enabled && FIRST_ROW_FIELDS.includes(field.id));
  const fullWidth = children.filter((field) => field.enabled && FULL_WIDTH_FIELDS.includes(field.id));
  const secondRow = children.filter((field) => field.enabled && SECOND_ROW_FIELDS.includes(field.id) && field.children);
  const reasonNodes = fullWidth.map(renderField).filter(Boolean);

  return (
    <EditorSection
      id={sectionData?.id}
      title={sectionData?.title}
      icon={editorSectionIcon(sectionData)}
      collapsible={Boolean(isEditable)}
    >
      <SectionStack divider="dashed">
        {firstRow.length ? <FieldGrid columns={3}>{firstRow.map(renderField)}</FieldGrid> : null}
        {reasonNodes.length ? <FieldGrid columns={1}>{reasonNodes}</FieldGrid> : null}
        {secondRow.map((group) => (
          <SubGroup key={group.id} label={group.title}>
            <FieldGrid columns={4}>{group.children.map(renderField)}</FieldGrid>
          </SubGroup>
        ))}
      </SectionStack>
    </EditorSection>
  );
}
