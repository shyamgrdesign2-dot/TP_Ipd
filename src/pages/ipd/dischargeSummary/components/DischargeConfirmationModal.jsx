import React, { Suspense, forwardRef, lazy } from "react";
import { DatePicker, TimePicker, Select, Input } from "antd";
import dayjs from "dayjs";
import { useLocation } from "react-router-dom";
import DrawerWrapper from "../../components/DrawerWrapper/DrawerWrapper.jsx";
import { defaultIcons } from "../../../../assets/images/icons/index.js";
import "./DischargeConfirmationModal.scss";
import { useIpdUiV2 } from "../../v2/kit";
import { isDischargeV2Workspace } from "../../v2/discharge/preview/dischargeV2Scope";
import useDischargeConfirmationController, {
  dateDisplayFormat,
  timeFormat,
} from "./useDischargeConfirmationController";

const DischargeConfirmationDrawerV2 = lazy(() =>
  import("../../v2/discharge/preview/DischargeConfirmationDrawerV2")
);

const DischargeConfirmationModalLegacy = forwardRef(
  (props, ref) => {
    const { open, closeClick, apiToCall } = props;
    // Behaviour (form state, master options, validation toasts, submit payload, clearFormData)
    // lives in the shared controller; the markup below is git HEAD.
    const {
      formData,
      configOptions,
      dischargeTypeOptions,
      dischargeReasonOptions,
      dischargePriorityOptions,
      readmissionRiskFallbackOptions,
      isIntimationFlow,
      isInitiateFlow,
      isEditDischargeDetailsFlow,
      isDischargeDetailsFlow,
      showPlanningFields,
      dischargeTypeField,
      dischargeTypeLabel,
      handleFieldChange,
      handleDischarge,
      parseDateValue,
    } = useDischargeConfirmationController(props, ref);

    return (
      <DrawerWrapper
        open={open}
        onClose={closeClick}
        width={580}
        onSave={handleDischarge}
        title={
          isIntimationFlow
            ? "Intimate Discharge Details"
            : isEditDischargeDetailsFlow
            ? "Edit Discharge Details"
            : isInitiateFlow
            ? "Intimate Discharge"
            : "Discharge Details"
        }
        saveButtonText={
          isIntimationFlow
            ? "Continue"
            : isEditDischargeDetailsFlow
            ? "Save Changes"
            : isInitiateFlow
            ? "Intimate Discharge"
            : apiToCall === "markPatientAsDischarged"
            ? "Discharge"
            : "Send Summary for Approval"
        }
        showDisclaimerBanner={false}
        sectionFrom="Discharge Summary"
      >
        <div className="discharge-confirmation-container">
          {/* Discharge Date and Time Row */}
          <div className="discharge-row">
            <div className="discharge-field">
              <label className="discharge-label">
                {isIntimationFlow
                  ? "Intimation Date"
                  : isDischargeDetailsFlow
                  ? "Planned Discharge Date"
                  : "Discharge Date"}
                {!isDischargeDetailsFlow && <span className="required-asterisk">*</span>}
              </label>
              <DatePicker
                className="w-100 popinput inputheight41"
                format={dateDisplayFormat}
                value={
                  parseDateValue(formData.dateOfDischarge, dateDisplayFormat)
                }
                onChange={(date) =>
                  handleFieldChange(
                    "dateOfDischarge",
                    date ? date.format(dateDisplayFormat) : null
                  )
                }
                suffixIcon={null}
                prefix={
                  <img src={defaultIcons.calendarPlainIcon} alt="calendar" />
                }
                placeholder="DD-MM-YYYY"
                allowClear
                inputReadOnly
              />
            </div>

            <div className="discharge-field">
              <label className="discharge-label">
                {isIntimationFlow
                  ? "Intimation Time"
                  : isDischargeDetailsFlow
                  ? "Planned Discharge Time"
                  : "Discharge Time"}
                {!isDischargeDetailsFlow && <span className="required-asterisk">*</span>}
              </label>
              <TimePicker
                className="w-100 popinput inputheight41"
                format={timeFormat}
                use12Hours
                value={
                  parseDateValue(formData.timeOfDischarge, timeFormat)
                }
                onChange={(time) =>
                  handleFieldChange(
                    "timeOfDischarge",
                    time ? time.format(timeFormat) : null
                  )
                }
                suffixIcon={null}
                prefix={<img src={defaultIcons.clockIcon} alt="clock" />}
                placeholder="hh:mm"
                allowClear
                inputReadOnly
                defaultOpenValue={dayjs("00:00 AM", timeFormat)}
              />
            </div>
          </div>

          {!isIntimationFlow ? (
            <>
              {/* Type of Discharge */}
              <div className="discharge-field">
                <label className="discharge-label">
                  {dischargeTypeLabel}<span className="required-asterisk">*</span>
                </label>
                <Select
                  className="autocomplete-custom w-100 popinput inputheight41"
                  placeholder={`Select ${dischargeTypeLabel}`}
                  options={configOptions.dischargeType.length ? configOptions.dischargeType : dischargeTypeOptions}
                  value={formData[dischargeTypeField] || undefined}
                  onChange={(val) => handleFieldChange(dischargeTypeField, val)}
                />
              </div>

              <div className="discharge-field">
                <label className="discharge-label">
                  Reason for Discharge<span className="required-asterisk">*</span>
                </label>
                <Select
                  className="autocomplete-custom w-100 popinput inputheight41"
                  placeholder="Select Reason for Discharge"
                  options={
                    configOptions.dischargeReason.length
                      ? configOptions.dischargeReason
                      : dischargeReasonOptions
                  }
                  value={formData.dischargeReason || undefined}
                  onChange={(val) => handleFieldChange("dischargeReason", val)}
                />
              </div>

              <div className="discharge-field">
                <label className="discharge-label">
                  Discharge Priority<span className="required-asterisk">*</span>
                </label>
                <Select
                  className="autocomplete-custom w-100 popinput inputheight41"
                  placeholder="Select Discharge Priority"
                  options={
                    configOptions.dischargePriority.length
                      ? configOptions.dischargePriority
                      : dischargePriorityOptions
                  }
                  value={formData.dischargePriority || undefined}
                  onChange={(val) => handleFieldChange("dischargePriority", val)}
                />
              </div>

              {showPlanningFields ? (
                <>
                  <div className="discharge-field">
                    <label className="discharge-label">
                      Post-discharge services needed
                    </label>
                    <div className="discharge-remarks-editor">
                      <Input.TextArea
                        className="discharge-remarks-input"
                        value={formData.postDischargeServices}
                        onChange={(event) =>
                          handleFieldChange(
                            "postDischargeServices",
                            event.target.value
                          )
                        }
                        placeholder="Enter post-discharge services if any"
                        autoSize={false}
                      />
                    </div>
                  </div>

                  <div className="discharge-field">
                    <label className="discharge-label">
                      OPD / follow-up bookings
                    </label>
                    <div className="discharge-remarks-editor">
                      <Input.TextArea
                        className="discharge-remarks-input"
                        value={formData.opdFollowupPlan}
                        onChange={(event) =>
                          handleFieldChange("opdFollowupPlan", event.target.value)
                        }
                        placeholder="Enter OPD or follow-up booking plan if any"
                        autoSize={false}
                      />
                    </div>
                  </div>

                  <div className="discharge-field">
                    <label className="discharge-label">Readmission risk</label>
                    <Select
                      className="autocomplete-custom w-100 popinput inputheight41"
                      placeholder="Select Readmission Risk"
                      options={
                        configOptions.readmissionRisk.length
                          ? configOptions.readmissionRisk
                          : readmissionRiskFallbackOptions
                      }
                      value={formData.readmissionRiskId || undefined}
                      onChange={(val) => handleFieldChange("readmissionRiskId", val)}
                    />
                  </div>
                </>
              ) : null}

              {/* Additional Remarks */}
              <div className="discharge-field">
                <label className="discharge-label">Additional Remarks</label>
                <div className="discharge-remarks-editor">
                  <Input.TextArea
                    className="discharge-remarks-input"
                    value={formData.dischargeRemarks}
                    onChange={(event) =>
                      handleFieldChange("dischargeRemarks", event.target.value)
                    }
                    placeholder="The patient is stable and has been discharged after careful consideration."
                    autoSize={false}
                  />
                </div>
              </div>
            </>
          ) : null}
        </div>
      </DrawerWrapper>
    );
  }
);

/**
 * Legacy drawer by default. The v2 drawer only when the IPD UI v2 flag is on AND the drawer is
 * opened from the patient workspace (the InPatients list also renders this drawer and is out of
 * the v2 scope). Both views share useDischargeConfirmationController, so the ref
 * (clearFormData) and the submit payload are identical.
 */
const DischargeConfirmationModal = forwardRef((props, ref) => {
  const isIpdUiV2 = useIpdUiV2();
  const { pathname } = useLocation();
  if (isIpdUiV2 && isDischargeV2Workspace(pathname)) {
    return (
      <Suspense fallback={null}>
        <DischargeConfirmationDrawerV2 {...props} ref={ref} />
      </Suspense>
    );
  }
  return <DischargeConfirmationModalLegacy {...props} ref={ref} />;
});

export default DischargeConfirmationModal;
