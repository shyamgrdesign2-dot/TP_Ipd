import React from "react";
import { DatePicker, Select, TimePicker } from "antd";
import {
  Button,
  Chip,
  Divider,
  LoadingIndicator,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import TabRxCanvas from "./canvas/TabRxCanvas";
import "./canvas/TabRxCanvas.scss";
import "./components/TabRxEntryCard.scss";
import "./IpdTabRxEditor.scss";
import useIpdTabRxEditorController, { TOOLBAR_GUTTER } from "./useIpdTabRxEditorController";


// Tab Form editor: handwrite an IPD form entry on the canvas.
//   Save            keeps the handwriting (with auto-digitize on, behaves like Digitize & Save)
//   Digitize & Save keeps the handwriting, then opens the review page (handwriting left,
//                   structured form right); saving there is what shows in the preview.
const IpdTabRxEditor = () => {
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
    timePeriod,
    otSurgeryEnd,
    draftCanvas,
    coarse,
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
    disabledFilledDate,
    onFilledDateChange,
    onFilledTimeChange,
    onOtSurgeryEndChange,
    getProcedureOptions,
    getProcedureValue,
    onProcedureSearch,
    onProcedureChange,
    getSurgeonOptions,
    getSurgeonValue,
    surgeonFilterOption,
    onSurgeonSearch,
    onSurgeonChange,
    onTimePeriodChange,
    getTimePeriodOptions,
  } = useIpdTabRxEditorController();

  if (!patientDetails) return null;

  return (
    <div className="tabrx-editor">
      <TesseractThemeProvider colorScheme="light">
        <header className="tabrx-editor__header">
          <div className="tabrx-editor__header-left">
            <Tooltip content="Back" side="bottom">
              <Button
                variant="ghost"
                theme="neutral"
                size={coarse ? "md" : "sm"}
                aria-label="Back"
                icon={<TPLibraryIcon name="chevron-left" variant="linear" size={20} />}
                onClick={handleBack}
                disabled={!!saving}
              />
            </Tooltip>
            <Divider orientation="vertical" className="tabrx-editor__divider" />
            <div className="tabrx-editor__title">{form.title}</div>
          </div>
          {canEdit && (
            <div className="tabrx-editor__header-actions">
              <Tooltip
                content={
                  templateLocked
                    ? "Letterhead cannot be changed while editing a saved note"
                    : "Letterhead"
                }
                side="bottom"
              >
                <Button
                  variant="tonal"
                  theme={showTemplateDrawer ? "primary" : "neutral"}
                  size={coarse ? "md" : "sm"}
                  aria-label="Letterhead"
                  aria-pressed={showTemplateDrawer}
                  disabled={templateLocked || !!saving}
                  // Linear by default, bulk while the letterhead panel is open (active).
                  icon={
                    <TPLibraryIcon
                      name="school-learning:note-2"
                      variant={showTemplateDrawer ? "bulk" : "linear"}
                      size={18}
                    />
                  }
                  onClick={toggleTemplates}
                />
              </Tooltip>
              <Divider orientation="vertical" className="tabrx-editor__divider" />
              {/* Labeled buttons: no hover tooltips — validation uses toast only. */}
              {otMissing.length ? (
                <Tooltip
                  content={`${otMissing.join(", ")} ${otMissing.length === 1 ? "is" : "are"} missing`}
                  side="bottom"
                >
                  <span className="tabrx-editor__save-guard">
                    <Button
                      variant="outline"
                      theme="primary"
                      size={coarse ? "md" : "sm"}
                      disabled
                    >
                      {savesAsDraft ? "Save draft" : "Save written"}
                    </Button>
                    <Button
                      variant="solid"
                      theme="primary"
                      size={coarse ? "md" : "sm"}
                      leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                      disabled
                    >
                      Digitize &amp; Save
                    </Button>
                  </span>
                </Tooltip>
              ) : (
                <span className="tabrx-editor__save-guard">
                  <Button
                    variant="outline"
                    theme="primary"
                    size={coarse ? "md" : "sm"}
                    onClick={handleSave}
                    disabled={!!saving}
                    loading={saving === "save"}
                  >
                    {savesAsDraft ? "Save draft" : "Save written"}
                  </Button>
                  <Button
                    variant="solid"
                    theme="primary"
                    size={coarse ? "md" : "sm"}
                    leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                    onClick={handleDigitizeAndSave}
                    disabled={!!saving}
                    loading={saving === "digitize"}
                  >
                    Digitize &amp; Save
                  </Button>
                </span>
              )}
            </div>
          )}
        </header>
      </TesseractThemeProvider>

      <div className="tabrx-filled">
        <div className="tabrx-filled__who">
          <span className="tabrx-filled__label">Filled by</span>
          <strong>{entry?.createdBy?.name || profile?.um_name}</strong>
          <TesseractThemeProvider colorScheme="light">
            <Chip size="sm" variant="soft" className="tabrx-author__role" label="Doctor" />
          </TesseractThemeProvider>
        </div>
        <div className="tabrx-filled__when">
          <span className="tabrx-filled__field">
            {formKey === "otNotes" && (
              <span className="tabrx-filled__label">Surgery date</span>
            )}
            <DatePicker
              size={coarse ? "middle" : "small"}
              aria-label="Entry date"
              value={filledDate}
              format="DD MMM YYYY"
              allowClear={false}
              disabledDate={disabledFilledDate}
              disabled={!canEdit}
              onChange={onFilledDateChange}
            />
          </span>
          <span className="tabrx-filled__field">
            {formKey === "otNotes" && (
              <span className="tabrx-filled__label">Surgery start</span>
            )}
            <TimePicker
              size={coarse ? "middle" : "small"}
              aria-label="Entry time"
              value={filledTime}
              format="hh:mm A"
              use12Hours
              allowClear={false}
              disabled={!canEdit}
              onChange={onFilledTimeChange}
            />
          </span>
          {formKey === "otNotes" && (
            <>
              <span className="tabrx-filled__field">
                <span className="tabrx-filled__label">
                  Surgery end <span className="tabrx-filled__req">*</span>
                </span>
                <TimePicker
                  size={coarse ? "middle" : "small"}
                  aria-label="Surgery end time"
                  value={otSurgeryEnd}
                  format="hh:mm A"
                  use12Hours
                  allowClear
                  disabled={!canEdit}
                  onChange={onOtSurgeryEndChange}
                />
              </span>
              <span className="tabrx-filled__field">
                <span className="tabrx-filled__label">
                  Surgery/Procedure <span className="tabrx-filled__req">*</span>
                </span>
                <Select
                  className="tabrx-filled__lookup"
                  size={coarse ? "middle" : "small"}
                  showSearch
                  allowClear
                  disabled={!canEdit}
                  popupMatchSelectWidth={false}
                  placeholder="Search procedure"
                  aria-label="Surgery/Procedure Name"
                  mode={isGenxHospital ? undefined : "multiple"}
                  optionLabelProp="label"
                  options={getProcedureOptions()}
                  value={getProcedureValue()}
                  onSearch={onProcedureSearch}
                  onChange={onProcedureChange}
                />
              </span>
              <span className="tabrx-filled__field">
                <span className="tabrx-filled__label">
                  Primary surgeon <span className="tabrx-filled__req">*</span>
                </span>
                <Select
                  className="tabrx-filled__lookup"
                  size={coarse ? "middle" : "small"}
                  showSearch
                  allowClear
                  disabled={!canEdit}
                  popupMatchSelectWidth={false}
                  placeholder="Select surgeon"
                  aria-label="Primary Surgeon"
                  mode={isGenxHospital ? undefined : "multiple"}
                  optionLabelProp="label"
                  options={getSurgeonOptions()}
                  value={getSurgeonValue()}
                  filterOption={surgeonFilterOption}
                  onSearch={onSurgeonSearch}
                  onChange={onSurgeonChange}
                />
              </span>
            </>
          )}
          <Select
            size={coarse ? "middle" : "small"}
            aria-label="Time period"
            value={timePeriod}
            disabled={!canEdit}
            onChange={onTimePeriodChange}
            options={getTimePeriodOptions()}
            popupMatchSelectWidth={false}
          />
        </div>
      </div>

      {!booting && !loadError && readOnly && (
        <div className="tabrx-editor__notice" role="note">
          {isOnlyViewMode
            ? "This patient is discharged. Forms are view only."
            : !isAuthor && entry?.createdBy?.name
              ? `Only ${entry.createdBy.name} can edit this entry.`
              : "You can view this entry but not edit it."}
        </div>
      )}

      {canEdit && isDigitized && (
        <div className="tabrx-editor__notice" role="note">
          This note is already digitized. Changing the handwriting removes the digitized version, and
          the note has to be digitized again. To correct the digitized text only, edit it from the
          Digital tab instead.
        </div>
      )}

      <div className="tabrx-editor__body">
        <div className="tabrx-editor__canvas">
          {booting ? (
            <div className="tabrx-editor__loading">
              <LoadingIndicator size="lg" label="Loading" />
            </div>
          ) : loadError ? (
            <div className="tabrx-editor__state" role="alert">
              <p>This entry could not be loaded. Go back and try again.</p>
              <Button variant="outline" theme="primary" size="sm" onClick={handleBack}>
                Back
              </Button>
            </div>
          ) : readOnly ? (
            <div className="tabrx-editor__readonly">
              {readOnlyUrls.length ? (
                readOnlyUrls.map((url, i) => (
                  <img key={url} src={url} alt={`Handwritten page ${i + 1}`} />
                ))
              ) : (
                <div className="tabrx-editor__state">
                  <p>No handwritten pages to show.</p>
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
            />
          )}
        </div>
      </div>

      {confirmDialog}
    </div>
  );
};

export default IpdTabRxEditor;
