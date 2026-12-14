/**
 * Surgery Details section of the v2 OT Notes form. Behaviour comes from
 * useSurgeryDetailsController (shared with legacy SurgeryDetails.jsx); option lists come from
 * otNotesHelpers (same keys, values, filtering and custom-entry rule as legacy). This file maps
 * kit field values back to what the legacy antd controls handed the handlers:
 *
 *   Surgery/Procedure Name*  multi (or single for GenX hospitals) server-searched picker.
 *                            onChange(values, options) with the same option objects (key JSON),
 *                            so "Add Custom" still creates the surgery master entry.
 *   Surgery Classification / Surgery Grade   GenX hospitals only, right after the procedure.
 *   Anaesthesia Type         General / Spinal / Epidural / Local / Sedation.
 *   Surgery Date*            DateField -> dayjs -> "D MMM YYYY" (controller, unchanged).
 *   Surgery Start / End Time* TimeField "HH:mm" -> dayjs -> "h:mm A" (controller, unchanged).
 *   Diagnosis                legacy remote RichTextEditWrapper (bridge), same props.
 *
 * Field order and the enabled filter follow the section config exactly as legacy
 * (first row: procedure (+ GenX lookups), anaesthesia; second row: date, start, end; then
 * diagnosis). Required marks are the legacy asterisks.
 */
import React from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { DateField, FieldGrid, SelectField, TimeField } from "../../../kit";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useSurgeryDetailsController from "../../../../otNotes/useSurgeryDetailsController";
import {
  ANAESTHESIA_TYPES,
  buildGenxLookupOptions,
  buildProcedureSelectOptions,
} from "../../../../otNotes/otNotesHelpers";
import { dateToLegacyPick, parseSurgeryDate, parseSurgeryTime, timeToLegacyPick } from "../otEditorFormat";
import { OT_EDITOR_ICONS, otSectionIcon } from "../otEditorIcons";
import EditorSection, { RemoteRichTextField } from "./EditorSection";
import { SearchMultiSelectField, SearchSelectField, useLegacyOptionCaches } from "./SearchPickers";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export const PROCEDURE_LABEL = "Surgery/Procedure Name";
export const PROCEDURE_PLACEHOLDER = "Search and select Surgery/Procedure";
export const DIAGNOSIS_PLACEHOLDER = "Enter pre-operative diagnosis (primary condition, comorbidities if relevant)";
const FIRST_ROW = ["procedureName", "anaesthesiaType"];
const SECOND_ROW = ["surgeryDate", "surgeryStartTime", "surgeryEndTime"];
const EMPTY_PARAGRAPH = [{ type: "paragraph", children: [{ text: "" }] }];

/** Kit option for the legacy custom entry: the query, marked "Add Custom" (legacy wording). */
const customOption = (option) => ({
  ...option,
  subtitle: "Add Custom",
  icon: <TPLibraryIcon name={OT_EDITOR_ICONS.addCustom} variant="linear" size={16} />,
});

export default function SurgeryDetailsSectionV2(props) {
  const {
    isEditable,
    sectionData,
    surgeryProcedureOptions,
    surgeryClassificationOptions,
    surgeryGradeOptions,
    showGenxSurgeryLookups,
    isZydusSingleProcedureSelect,
    initialValue,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    searchQuery,
    patientId,
    admissionId,
    handleProcedureSearch,
    handleProcedureChange,
    handleGenxLookupChange,
    selectSurgeryClassification,
    selectSurgeryGrade,
    handleAnaesthesiaTypeChange,
    handleSurgeryDateChange,
    handleSurgeryStartTimeChange,
    handleSurgeryEndTimeChange,
    diagnosisTemplates,
    diagnosisTemplatesLoading,
    handleDiagnosisTemplateSelected,
    handleDiagnosisAddTemplate,
    handleDiagnosisUpdateTemplate,
    handleDiagnosisDeleteTemplate,
    refreshDiagnosisTemplates,
    handleAIRecordingComplete,
    handleDiagnosisChange,
    handleDiagnosisErase,
  } = useSurgeryDetailsController(props);

  const optionCacheFor = useLegacyOptionCaches();

  const enabled = (ids) => (sectionData?.children || []).filter((field) => field.enabled && ids.includes(field.id));

  const renderProcedure = (field) => {
    const legacyOptions = buildProcedureSelectOptions({
      surgeryProcedureOptions,
      searchQuery,
      isZydusSingleProcedureSelect,
      renderLabel: (item) => item.name,
      renderCustomLabel: (trimmedQuery) => trimmedQuery,
    });
    const options = legacyOptions.map((option) => (option.customLabel ? customOption(option) : option));
    // Same option objects antd handed onChange (current list, else the cached one of a value
    // that is still selected), so "Add Custom" and GenX service picks behave exactly as legacy.
    const procedureCache = optionCacheFor(isZydusSingleProcedureSelect ? "procedure-single" : "procedure-multi");
    const optionOf = (value) => procedureCache.get(value);

    if (isZydusSingleProcedureSelect) {
      const value = (Array.isArray(initialValue?.procedureName) ? initialValue?.procedureName[0] : initialValue?.procedureName) || "";
      procedureCache.sync(legacyOptions, value ? [value] : []);
      return (
        <SearchSelectField
          key={field.id}
          span={2}
          label={PROCEDURE_LABEL}
          required
          options={options}
          value={value}
          placeholder={PROCEDURE_PLACEHOLDER}
          searchPlaceholder={PROCEDURE_PLACEHOLDER}
          clearable
          onSearch={handleProcedureSearch}
          onChange={(next) => (next === "" || next == null ? handleProcedureChange(undefined, undefined) : handleProcedureChange(next, optionOf(next)))}
        />
      );
    }

    const current = initialValue?.procedureName;
    const values = Array.isArray(current) ? current : current ? [current] : [];
    procedureCache.sync(legacyOptions, values);
    return (
      <SearchMultiSelectField
        key={field.id}
        span={2}
        label={PROCEDURE_LABEL}
        required
        options={options}
        value={values}
        placeholder={PROCEDURE_PLACEHOLDER}
        searchPlaceholder={PROCEDURE_PLACEHOLDER}
        onSearch={handleProcedureSearch}
        onChange={(next) => handleProcedureChange(next, next.map(optionOf))}
      />
    );
  };

  const renderGenxLookup = ({ id, label, placeholder, options, selected, onSelect }) => {
    const lookupOptions = buildGenxLookupOptions(options, (item) => item.lookupName);
    return (
      <SelectField
        key={id}
        label={label}
        options={lookupOptions}
        value={selected?.lookUpId ? String(selected.lookUpId) : ""}
        placeholder={placeholder}
        searchable
        clearable
        onChange={(next) =>
          next === "" || next == null
            ? handleGenxLookupChange(onSelect, undefined, undefined)
            : handleGenxLookupChange(
                onSelect,
                next,
                lookupOptions.find((option) => option.value === next),
              )
        }
      />
    );
  };

  const renderField = (field) => {
    switch (field.id) {
      case "procedureName":
        return renderProcedure(field);
      case "anaesthesiaType":
        return (
          <SelectField
            key={field.id}
            label={field.title}
            options={ANAESTHESIA_TYPES.map((type) => ({ value: type, label: type }))}
            value={initialValue?.anaesthesiaType || ""}
            placeholder="Select Anaesthesia Type"
            onChange={(next) => handleAnaesthesiaTypeChange(next)}
          />
        );
      case "surgeryDate":
        return (
          <DateField
            key={field.id}
            label={field.title}
            required
            value={parseSurgeryDate(initialValue?.surgeryDate)}
            onChange={(date) => handleSurgeryDateChange(dateToLegacyPick(date))}
          />
        );
      case "surgeryStartTime":
        return (
          <TimeField
            key={field.id}
            label={field.title}
            required
            value={parseSurgeryTime(initialValue?.surgeryStartTime)}
            onChange={(hhmm) => handleSurgeryStartTimeChange(timeToLegacyPick(hhmm))}
          />
        );
      case "surgeryEndTime":
        return (
          <TimeField
            key={field.id}
            label={field.title}
            required
            value={parseSurgeryTime(initialValue?.surgeryEndTime)}
            onChange={(hhmm) => handleSurgeryEndTimeChange(timeToLegacyPick(hhmm))}
          />
        );
      default:
        return null;
    }
  };

  const firstRow = enabled(FIRST_ROW);
  const secondRow = enabled(SECOND_ROW);
  const diagnosis = enabled(["diagnosis"]);

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={otSectionIcon(sectionData)} collapsible={isEditable}>
      {firstRow.length ? (
        <FieldGrid columns={4}>
          {firstRow.map((field) => (
            <React.Fragment key={field.id}>
              {renderField(field)}
              {field.id === "procedureName" && showGenxSurgeryLookups ? (
                <>
                  {renderGenxLookup({
                    id: "surgeryClassification",
                    label: "Surgery Classification",
                    placeholder: "Select Surgery Classification",
                    options: surgeryClassificationOptions,
                    selected: initialValue?.surgeryClassification,
                    onSelect: selectSurgeryClassification,
                  })}
                  {renderGenxLookup({
                    id: "surgeryGrade",
                    label: "Surgery Grade",
                    placeholder: "Select Surgery Grade",
                    options: surgeryGradeOptions,
                    selected: initialValue?.surgeryGrade,
                    onSelect: selectSurgeryGrade,
                  })}
                </>
              ) : null}
            </React.Fragment>
          ))}
        </FieldGrid>
      ) : null}

      {secondRow.length ? <FieldGrid columns={3}>{secondRow.map(renderField)}</FieldGrid> : null}

      {diagnosis.map((field) =>
        !isEditable && !initialValue?.diagnosis ? null : (
          <RemoteRichTextField key={field.id} label={field.title} fieldId={field.id}>
            <RichTextEditWrapper
              readOnly={!isEditable}
              showToolbar={isEditable}
              showActionBtns={isEditable}
              title={field?.title}
              width="100%"
              showAutoFill={false}
              containerClass="wrapper-class"
              opdDate="11 Sep 2025"
              showVoiceAI={isEditable && patientId && admissionId}
              showMicrophone={true}
              voiceAiIcon={defaultAssetIcons.voiceAiIcon}
              onVoiceAIRecordingComplete={handleAIRecordingComplete}
              templates={diagnosisTemplates}
              templateType="entries"
              showTempButtons={isEditable}
              onTemplate={refreshDiagnosisTemplates}
              onTemplateSelected={handleDiagnosisTemplateSelected}
              addTemplate={handleDiagnosisAddTemplate}
              updateTemplate={handleDiagnosisUpdateTemplate}
              onDeleteTemplateClicked={handleDiagnosisDeleteTemplate}
              loading={diagnosisTemplatesLoading}
              onChange={handleDiagnosisChange}
              initialValue={initialValue?.diagnosis ? initialValue?.diagnosis : EMPTY_PARAGRAPH}
              placeholder={DIAGNOSIS_PLACEHOLDER}
              onSave={() => {}}
              onErase={handleDiagnosisErase}
              newAutoFillTextToAppend={autoFillTextToAppend}
              setNewAutoFillTextToAppend={setAutoFillTextToAppend}
            />
          </RemoteRichTextField>
        ),
      )}
    </EditorSection>
  );
}
