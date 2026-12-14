/**
 * TabRxEditorV2: the Stylus (Tab Form) editor page, v2. Route element for
 * /ipd/patient-details/tab-rx (inside WriteNotesGate, wired by App.js).
 *
 * Behaviour is the shared useIpdTabRxEditorController (entry boot, draft recovery, letterhead
 * preference, back / unload guards, Save, Digitize & Save, OT surgery details, read-only
 * pages). The canvas engine (tabRx/canvas/**, its pen Toolbar included) is mounted unchanged
 * with the same props; only the chrome around it is rebuilt:
 *
 *   header   DS Header 52px: [outline back | divider] Title + patient line .. [Letterhead] [Save written] [Digitize & Save]
 *            portrait / narrow (useEditorOrientation compact): .. [Letterhead] [Save v] (split:
 *            Save written, Digitize & Save); the pen toolbar docks at the bottom in portrait, left in landscape
 *   band     Being filled by Dr. Name [Doctor] ............................ Date  Time  Period (sm)
 *            OT only, one compact second row: Surgery end, Surgery/Procedure, Primary surgeon
 *   notices  read-only reason / digitized warning (V2Alert, legacy copy)
 *   body     the canvas, the saved pages (read-only), loading or the load error
 */
import React, { useMemo, useRef } from "react";
import {
  Button,
  Dropdown,
  Header,
  LoadingIndicator,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import {
  ActionIcon,
  LetterheadGlyph,
  DateField,
  EmptyState,
  InfoStrip,
  OverflowMenu,
  RequiredMark,
  ScopeRoot,
  SelectField,
  TimeField,
  V2Alert,
  formatPatient,
} from "../kit";
import useIpdTabRxEditorController, {
  TOOLBAR_GUTTER,
} from "../../tabRx/useIpdTabRxEditorController";
import TabRxCanvas from "../../tabRx/canvas/TabRxCanvas";
import useV2TabRxConfirm from "./useV2TabRxConfirm";
import useEditorOrientation from "./useEditorOrientation";
import { keepMenuOnScreen } from "./EntryModeButtonV2";
import { HW_ICONS } from "./handwrittenIcons";
import {
  fromDropdownValue,
  optionArgFor,
  toDayjsDate,
  toDayjsTime,
  toHHmm,
  uniqueOptions,
} from "./editorGlue";
import styles from "./TabRxEditorV2.module.css";

export const EDITOR_COPY = Object.freeze({
  dischargedReadOnly: "This patient is discharged. Forms are view only.",
  viewOnly: "You can view this entry but not edit it.",
  digitizedNotice:
    "This note is already digitized. Changing the handwriting removes the digitized version, and the note has to be digitized again. To correct the digitized text only, edit it from the Digital tab instead.",
  loadError: "This entry could not be loaded. Go back and try again.",
  noPages: "No handwritten pages to show.",
  letterheadLocked: "Letterhead cannot be changed while editing a saved note",
});

/** "Name (F, 18Y)" from the route state; null when the route carried no patient name. */
export function patientLineOf(patientDetails, patientData) {
  const d = patientDetails?.details || {};
  const name = d.name || patientData?.pm_fullname;
  if (!name) return null;
  return formatPatient({
    name,
    gender: d.gender || patientData?.pm_gender,
    age: d.age ?? patientData?.ageYears,
  });
}

/**
 * A server-searched picker: the Tesseract Dropdown, plus the legacy `onSearch` (typing in the
 * menu's search field bubbles a React change event through the portal to this wrapper).
 */
/** A compact inline label ("Surgery end *") in front of one OT control; the control keeps its own a11y label. */
function InlineField({ label, required, className, children }) {
  return (
    <div className={[styles.inline, className].filter(Boolean).join(" ")}>
      <span className={styles.inlineLabel} aria-hidden="true">
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      {children}
    </div>
  );
}

/**
 * A server-searched picker: the Tesseract Dropdown, plus the legacy `onSearch` (typing in the
 * menu's search field bubbles a React change event through the portal to this wrapper).
 */
function SearchPicker({
  label,
  ariaLabel,
  required,
  onSearch,
  className,
  ...dropdownProps
}) {
  return (
    <div
      className={[styles.inline, className].filter(Boolean).join(" ")}
      data-kit="picker-field"
      onChange={
        onSearch
          ? (event) => {
              if (event.target?.tagName === "INPUT")
                onSearch(event.target.value);
            }
          : undefined
      }
    >
      <span className={styles.inlineLabel}>
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      <Dropdown
        ariaLabel={ariaLabel || label}
        searchable
        width="auto"
        size="sm"
        placeholder="Select"
        {...dropdownProps}
      />
    </div>
  );
}

export default function TabRxEditorV2() {
  const {
    patient_data,
    patientDetails,
    formKey,
    form,
    savesAsDraft,
    profile,
    isGenxHospital,
    isOnlyViewMode,
    admissionId,
    canvasRef,
    confirmDialog,
    entry,
    booting,
    filledDate,
    filledTime,
    otSurgeryEnd,
    draftCanvas,
    showTemplateDrawer,
    saving,
    loadError,
    metadataLoaded,
    isSelectLetterHead,
    userFormatPref,
    initialTemplateId,
    editBackgroundImages,
    isAuthor,
    readOnly,
    canEdit,
    templateLocked,
    otMissing,
    handleSave,
    handleDigitizeAndSave,
    handleBack,
    rememberTemplate,
    toggleTemplates,
    isDigitized,
    markInkChanged,
    readOnlyUrls,
    onFilledDateChange,
    onFilledTimeChange,
    onOtSurgeryEndChange,
    getProcedureOptions,
    getProcedureValue,
    onProcedureSearch,
    onProcedureChange,
    getSurgeonOptions,
    getSurgeonValue,
    onSurgeonSearch,
    onSurgeonChange,
    onTimePeriodChange,
    getTimePeriodOptions,
    timePeriod,
  } = useIpdTabRxEditorController(useV2TabRxConfirm);

  // Future dates are not selectable (legacy disabledDate). Stable for the DatePicker.
  const today = useMemo(() => new Date(), []);
  // Owner, 09-Dec-2026: the whole page follows the iPad orientation (header folds, toolbar docks).
  const canvasHostRef = useRef(null);
  const saveSplitRef = useRef(null);
  const { portrait, compact, toolbarKey } = useEditorOrientation({
    canvasHostRef,
  });

  if (!patientDetails) return null;

  const isOt = formKey === "otNotes";
  const patientLine = patientLineOf(patientDetails, patient_data);
  const saveLabel = savesAsDraft ? "Save draft" : "Save written";
  const missingText = otMissing.length
    ? `${otMissing.join(", ")} ${otMissing.length === 1 ? "is" : "are"} missing`
    : "";

  const saveButtons = (
    <span className={styles.saveGroup}>
      {/* Owner, 09-Dec-2026: tonal blue on the header, and small (36px) like Letterhead. */}
      <Button
        variant="tonal"
        theme="primary"
        size="sm"
        onClick={otMissing.length ? undefined : handleSave}
        disabled={!!otMissing.length || !!saving}
        loading={!otMissing.length && saving === "save"}
      >
        {saveLabel}
      </Button>
      <Button
        variant="solid"
        theme="primary"
        size="sm"
        leftIcon={
          <TPLibraryIcon name={HW_ICONS.digitize} variant="linear" size={18} />
        }
        onClick={otMissing.length ? undefined : handleDigitizeAndSave}
        disabled={!!otMissing.length || !!saving}
        loading={!otMissing.length && saving === "digitize"}
      >
        Digitize &amp; Save
      </Button>
    </span>
  );

  const saveBlocked = !!otMissing.length || !!saving;
  // Portrait / narrow: one split "Save" (main click saves the handwriting; the menu has both
  // actions, labelled as on the wide header). Same handlers, same disabled rules.
  // The DS split menu opens at the button's left edge and ran off the right of the screen: keep it
  // on screen (same fix as the hero entry CTA). Timers, not frames (frames pause in a hidden window).
  const compactSave = (
    <span
      ref={saveSplitRef}
      className={styles.saveGroup}
      onClickCapture={() =>
        setTimeout(() => keepMenuOnScreen(saveSplitRef.current, 0, { noWrap: true }), 32)
      }
    >
      <Button
        variant="solid"
        theme="primary"
        size="sm"
        onClick={otMissing.length ? undefined : handleSave}
        disabled={saveBlocked}
        loading={!otMissing.length && !!saving}
        menu={[
          {
            id: "save",
            label: saveLabel,
            icon: (
              <TPLibraryIcon name={HW_ICONS.pen} variant="linear" size={18} />
            ),
            disabled: saveBlocked,
            onClick: handleSave,
          },
          {
            id: "digitize",
            label: "Digitize & Save",
            icon: (
              <TPLibraryIcon
                name={HW_ICONS.digitize}
                variant="linear"
                size={18}
              />
            ),
            disabled: saveBlocked,
            onClick: handleDigitizeAndSave,
          },
        ]}
      >
        Save
      </Button>
    </span>
  );
  const saveControl = compact ? compactSave : saveButtons;

  const procedureOptions = isOt ? uniqueOptions(getProcedureOptions()) : [];
  const surgeonOptions = isOt ? uniqueOptions(getSurgeonOptions()) : [];

  const notice =
    !booting && !loadError && readOnly
      ? isOnlyViewMode
        ? EDITOR_COPY.dischargedReadOnly
        : !isAuthor && entry?.createdBy?.name
          ? `Only ${entry.createdBy.name} can edit this entry.`
          : EDITOR_COPY.viewOnly
      : null;

  // The entry date / time pickers (Surgery date / start on OT). Same values, rules and handlers;
  // only where they render depends on the editor type.
  const filledDateField = (
    <DateField
      label={isOt ? "Surgery date" : "Date"}
      value={filledDate}
      maxDate={today}
      disabled={!canEdit}
      className={styles.date}
      pickerProps={{ size: "sm" }}
      onChange={(date) => onFilledDateChange(toDayjsDate(date))}
    />
  );
  const filledTimeField = (
    <TimeField
      label={isOt ? "Surgery start" : "Time"}
      value={toHHmm(filledTime)}
      disabled={!canEdit}
      className={styles.time}
      pickerProps={{ size: "sm" }}
      onChange={(value) =>
        onFilledTimeChange(toDayjsTime(value, filledTime))
      }
    />
  );

  return (
    <ScopeRoot
      surface="handwritten-editor"
      fill
      className={styles.page}
      data-orientation={portrait ? "portrait" : "landscape"}
      data-compact={compact ? "" : undefined}
    >
      {/* DS Header, as the kit EditorShell: 52px, outline back arrow + divider, title + patient. */}
      <Header
        className={styles.header}
        height={52}
        back
        // The back stays inert while saving (was disabled={!!saving}); the DS back has no disabled prop.
        onBack={() => {
          if (!saving) handleBack();
        }}
        backIcon="arrow-left3"
        backIconVariant="outline"
        data-saving={saving ? "" : undefined}
        title={<span className={styles.title}>{form.title}</span>}
        subtitle={
          patientLine ? (
            <span className={styles.subtitle}>{patientLine}</span>
          ) : undefined
        }
        trailing={
          canEdit ? (
            <div className={styles.headerActions}>
              {/* Owner, 09-Dec-2026: Letterhead is the only page tool, so it stays an icon at every
                  width; a one-item "Page options" menu hid it for no gain. */}
                <ActionIcon
                  icon={HW_ICONS.letterhead}
                  glyph={<LetterheadGlyph />}
                  label="Letterhead"
                  theme={showTemplateDrawer ? "primary" : "neutral"}
                  pressed={showTemplateDrawer}
                  tooltipSide="bottom"
                  disabled={templateLocked || !!saving}
                  disabledReason={
                    templateLocked ? EDITOR_COPY.letterheadLocked : undefined
                  }
                  onClick={toggleTemplates}
                />
              {otMissing.length ? (
                <Tooltip content={missingText} side="bottom">
                  {compact ? (
                    saveControl
                  ) : (
                    <span className={styles.saveGroup}>{saveControl}</span>
                  )}
                </Tooltip>
              ) : (
                saveControl
              )}
            </div>
          ) : undefined
        }
      />

      {/* The forms' "Being filled by" band (kit FilledByStrip look, on the kit InfoStrip so the
          editor keeps its own rules: disabled when read-only, no future date, OT labels). It sits
          outside the canvas scroll, so it stays put while the pages scroll. */}
      <div className={styles.band}>
        <InfoStrip
          variant="band"
          label="Being filled by"
          name={entry?.createdBy?.name || profile?.um_name}
          role="Doctor"
          className={styles.strip}
        >
          <div className={styles.controls}>
            {/* OT: the surgery date and start move to the surgery row with visible labels
                (owner, 09-Dec-2026), so all five surgery fields read in order on one line. */}
            {isOt ? null : filledDateField}
            {isOt ? null : filledTimeField}
            <SelectField
              options={getTimePeriodOptions()}
              value={timePeriod}
              disabled={!canEdit}
              onChange={onTimePeriodChange}
              className={styles.period}
              dropdownProps={{ ariaLabel: "Time period", size: "sm" }}
            />
          </div>
        </InfoStrip>
        {isOt ? (
          <div className={styles.otRow} data-kit="ot-details">
            <InlineField label="Surgery date" className={styles.otTime}>
              {filledDateField}
            </InlineField>
            <InlineField label="Surgery start" className={styles.otTime}>
              {filledTimeField}
            </InlineField>
            <InlineField label="Surgery end" required className={styles.otTime}>
              <TimeField
                label="Surgery end"
                required
                value={toHHmm(otSurgeryEnd)}
                disabled={!canEdit}
                className={styles.otControl}
                pickerProps={{ size: "sm" }}
                onChange={(value) =>
                  onOtSurgeryEndChange(toDayjsTime(value, otSurgeryEnd))
                }
              />
            </InlineField>
            <SearchPicker
              label="Surgery/Procedure"
              ariaLabel="Surgery/Procedure Name"
              required
              className={styles.otPicker}
              mode={isGenxHospital ? "single" : "multi"}
              chips={!isGenxHospital}
              optionControl={isGenxHospital ? "none" : "checkbox"}
              clearable={isGenxHospital}
              placeholder="Search procedure"
              disabled={!canEdit}
              options={procedureOptions}
              value={
                isGenxHospital
                  ? (getProcedureValue() ?? "")
                  : getProcedureValue()
              }
              onSearch={onProcedureSearch}
              onChange={(value) => {
                const next = fromDropdownValue(value);
                onProcedureChange(next, optionArgFor(next, procedureOptions));
              }}
            />
            <SearchPicker
              label="Primary surgeon"
              ariaLabel="Primary Surgeon"
              required
              className={styles.otPicker}
              mode={isGenxHospital ? "single" : "multi"}
              chips={!isGenxHospital}
              optionControl={isGenxHospital ? "none" : "checkbox"}
              clearable={isGenxHospital}
              placeholder="Select surgeon"
              disabled={!canEdit}
              options={surgeonOptions}
              value={
                isGenxHospital ? (getSurgeonValue() ?? "") : getSurgeonValue()
              }
              // GenX filters the loaded surgeon master by label (legacy surgeonFilterOption,
              // the Dropdown search does the same); others search the doctor list on the
              // server (onSurgeonSearch is undefined for GenX, as legacy).
              onSearch={onSurgeonSearch}
              onChange={(value) => {
                const next = fromDropdownValue(value);
                onSurgeonChange(next, optionArgFor(next, surgeonOptions));
              }}
            />
          </div>
        ) : null}
      </div>

      {notice ? (
        <V2Alert tone="info" className={styles.notice}>
          {notice}
        </V2Alert>
      ) : null}
      {canEdit && isDigitized ? (
        <V2Alert tone="warning" className={styles.notice}>
          {EDITOR_COPY.digitizedNotice}
        </V2Alert>
      ) : null}

      <div className={styles.body}>
        <div className={styles.canvas} ref={canvasHostRef}>
          {booting ? (
            <div className={styles.state} role="status">
              <LoadingIndicator size="lg" label="Loading" />
            </div>
          ) : loadError ? (
            <div className={styles.state} role="alert">
              <EmptyState
                icon={HW_ICONS.danger}
                title={EDITOR_COPY.loadError}
                action={
                  <Button
                    variant="outline"
                    theme="primary"
                    size="md"
                    onClick={handleBack}
                  >
                    Back
                  </Button>
                }
              />
            </div>
          ) : readOnly ? (
            <div className={styles.readonly}>
              {readOnlyUrls.length ? (
                readOnlyUrls.map((url, i) => (
                  <img key={url} src={url} alt={`Handwritten page ${i + 1}`} />
                ))
              ) : (
                <div className={styles.state}>
                  <EmptyState
                    size="sm"
                    icon={HW_ICONS.pen}
                    title={EDITOR_COPY.noPages}
                  />
                </div>
              )}
            </div>
          ) : (
            <TabRxCanvas
              ref={canvasRef}
              patient={patient_data}
              profile={profile}
              initialTemplateId={
                editBackgroundImages.length ? null : initialTemplateId
              }
              initialCanvasData={draftCanvas || entry?.canvasData || null}
              backgroundImages={editBackgroundImages}
              lockTemplateSelection={templateLocked}
              // Scroll is remembered per entry (a new entry per form) for the session.
              viewKey={entry?.id || `new:${admissionId || ""}:${formKey}`}
              showTemplateDrawer={showTemplateDrawer && !templateLocked}
              onToggleTemplateDrawer={toggleTemplates}
              metadataLoaded={metadataLoaded}
              isSelectLetterHead={isSelectLetterHead}
              userFormatPref={userFormatPref}
              onContentChange={markInkChanged}
              onTemplatePick={rememberTemplate}
              leftInset={TOOLBAR_GUTTER - 66 + 24}
              toolbarKey={toolbarKey}
            />
          )}
        </div>
      </div>

      {confirmDialog}
    </ScopeRoot>
  );
}
