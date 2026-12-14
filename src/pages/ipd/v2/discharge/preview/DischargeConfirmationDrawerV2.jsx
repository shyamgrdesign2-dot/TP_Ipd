/**
 * DischargeConfirmationDrawerV2: v2 view of dischargeSummary/components/DischargeConfirmationModal.jsx
 * (the discharge details drawer: send for approval, intimate / initiate discharge, edit discharge
 * details, mark discharged). Rendered by the legacy file's switch when the flag is on and the
 * drawer is opened from the patient workspace.
 *
 * Behaviour is the legacy drawer's, through useDischargeConfirmationController (moved verbatim):
 * form state and defaults, master-config options and their reconciliation, field change (type and
 * summary type kept in step), the required-field toasts, the submit payload and the
 * clearFormData imperative handle (so the forwarded ref works exactly as legacy).
 *
 * View glue (display only, payload untouched):
 *   date  DS DatePicker (DateField). The value shown is parseDateValue(formData.dateOfDischarge);
 *         a pick is stored as dayjs(date).format("DD-MM-YYYY"), exactly what the legacy
 *         onChange stored (date.format(dateDisplayFormat)); Clear stores null.
 *   time  DS time picker (TimeField, 12-hour). A pick "HH:mm" is stored as
 *         dayjs(time, "HH:mm").format("hh:mm A"), exactly the legacy time.format(timeFormat).
 *   selects  the legacy option lists (configured masters, else the legacy fallbacks); option
 *         labels are the legacy text, values unchanged.
 *
 * Drawer grammar (godbook): close cross first, title "Add <title>" (legacy DrawerWrapper text),
 * the save CTA (legacy label per flow) solid primary in the header. Width 580, as legacy.
 */
import React, { forwardRef } from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import {
  DateField,
  FieldGrid,
  FormDrawer,
  SelectField,
  TextAreaField,
  TimeField,
} from "../../kit";
import useDischargeConfirmationController, {
  dateDisplayFormat,
  timeFormat,
} from "../../../dischargeSummary/components/useDischargeConfirmationController";
import {
  confirmationDrawerTitle,
  confirmationSaveLabel,
  dateFieldLabel,
  timeFieldLabel,
  toFieldOptions,
  toPickerTime,
  toStoredDate,
  toStoredTime,
} from "./dischargeConfirmationView";
import styles from "./DischargeConfirmationDrawerV2.module.css";

const DischargeConfirmationDrawerV2 = forwardRef(function DischargeConfirmationDrawerV2(props, ref) {
  const { open, closeClick, apiToCall } = props;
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

  const flow = { apiToCall, isIntimationFlow, isEditDischargeDetailsFlow, isInitiateFlow, isDischargeDetailsFlow };
  const dateValue = parseDateValue(formData.dateOfDischarge, dateDisplayFormat);
  const timeValue = parseDateValue(formData.timeOfDischarge, timeFormat);
  const timeText = toPickerTime(timeValue);

  return (
    <FormDrawer
      open={!!open}
      onOpenChange={(next) => {
        if (!next) closeClick?.();
      }}
      title={confirmationDrawerTitle(flow)}
      size={580}
      surface="discharge-confirmation"
      actions={
        <Button variant="solid" theme="primary" onClick={handleDischarge}>
          {confirmationSaveLabel(flow)}
        </Button>
      }
    >
      <div className={styles.body} data-discharge="confirmation-form">
        <FieldGrid columns={2}>
          <DateField
            label={dateFieldLabel(flow)}
            required={!isDischargeDetailsFlow}
            value={dateValue && dateValue.isValid() ? dateValue : null}
            placeholder="DD-MM-YYYY"
            onChange={(date) => handleFieldChange("dateOfDischarge", toStoredDate(date, dateDisplayFormat))}
          />
          <TimeField
            label={timeFieldLabel(flow)}
            required={!isDischargeDetailsFlow}
            value={timeText}
            placeholder="hh:mm"
            onChange={(time) => handleFieldChange("timeOfDischarge", toStoredTime(time, timeFormat))}
          />

          {!isIntimationFlow ? (
            <>
              <SelectField
                full
                label={dischargeTypeLabel}
                required
                placeholder={`Select ${dischargeTypeLabel}`}
                options={toFieldOptions(
                  configOptions.dischargeType.length ? configOptions.dischargeType : dischargeTypeOptions
                )}
                value={formData[dischargeTypeField] || undefined}
                onChange={(val) => handleFieldChange(dischargeTypeField, val)}
              />
              <SelectField
                full
                label="Reason for Discharge"
                required
                placeholder="Select Reason for Discharge"
                options={toFieldOptions(
                  configOptions.dischargeReason.length ? configOptions.dischargeReason : dischargeReasonOptions
                )}
                value={formData.dischargeReason || undefined}
                onChange={(val) => handleFieldChange("dischargeReason", val)}
              />
              <SelectField
                full
                label="Discharge Priority"
                required
                placeholder="Select Discharge Priority"
                options={toFieldOptions(
                  configOptions.dischargePriority.length
                    ? configOptions.dischargePriority
                    : dischargePriorityOptions
                )}
                value={formData.dischargePriority || undefined}
                onChange={(val) => handleFieldChange("dischargePriority", val)}
              />

              {showPlanningFields ? (
                <>
                  <TextAreaField
                    label="Post-discharge services needed"
                    placeholder="Enter post-discharge services if any"
                    value={formData.postDischargeServices}
                    onChange={(value) => handleFieldChange("postDischargeServices", value)}
                  />
                  <TextAreaField
                    label="OPD / follow-up bookings"
                    placeholder="Enter OPD or follow-up booking plan if any"
                    value={formData.opdFollowupPlan}
                    onChange={(value) => handleFieldChange("opdFollowupPlan", value)}
                  />
                  <SelectField
                    full
                    label="Readmission risk"
                    placeholder="Select Readmission Risk"
                    options={toFieldOptions(
                      configOptions.readmissionRisk.length
                        ? configOptions.readmissionRisk
                        : readmissionRiskFallbackOptions
                    )}
                    value={formData.readmissionRiskId || undefined}
                    onChange={(val) => handleFieldChange("readmissionRiskId", val)}
                  />
                </>
              ) : null}

              <TextAreaField
                label="Additional Remarks"
                placeholder="The patient is stable and has been discharged after careful consideration."
                value={formData.dischargeRemarks}
                onChange={(value) => handleFieldChange("dischargeRemarks", value)}
              />
            </>
          ) : null}
        </FieldGrid>
      </div>
    </FormDrawer>
  );
});

export default DischargeConfirmationDrawerV2;
