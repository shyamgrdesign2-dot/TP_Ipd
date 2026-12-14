import FilterDropdown from "./FilterDropdown";
import IpdSortIcon from "../../presentation/IpdSortIcon";
import { patientDemographics } from "../../presentation/IpdPatientIdentity";
import IpdEmptyState from "../../presentation/IpdEmptyState";
import { withDr } from "../../presentation/ipdNames";
import { Button as TesseractButton, DataCell, Skeleton as TesseractSkeleton, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import tableStyles from "../../presentation/IpdTable.module.scss";
import popupStyles from "../../presentation/IpdPopup.module.scss";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Table, Popover, message, Drawer, Tag, Skeleton, Tooltip, Modal, Input, AutoComplete } from "antd";
import moment from "moment";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import Referral from "./Referral";
import "../InPatients.scss";
import { defaultIcons } from "../../../../assets/images/icons";
import { defaultIcons as newIcons } from "../../../../assets/images/indices";
import {
  markPatientAsDischarged,
  markIntimationDischarge,
  initiateDischarge,
  updateDischargeDetails,
} from "../../../../redux/ipd/ipdSlice";
import {
  approveDischargeSummary,
  cancelDischarge,
  revokeDischargeSummary,
} from "../../../../redux/ipd/dischargeSummarySlice";
import { markForResearch } from "../../../../redux/ipd/researchDashboardSlice";
import ApiResearchDashboard from "../../../../api/services/ipd/ApiResearchDashboard";
import { updatePatientInList, fetchBillingByAdmissionIds, updateBillDataForAdmission } from "../../../../redux/ipd/inPatientsSlice";
import { usePatientsData } from "../hooks/usePatientsData";
import {
  getGenxAccessTokenData,
  getTokenData,
  isEmptyRichText,
  isGenxIntegratedIpdHospital,
  isMaheIpd,
  transformAdmissionToPatient,
} from "../../../../utils/utils";
import { ipdActionErrorMessage } from "../../../../api/services/ipd/ipdApiClient";
import DischargeConfirmationModal from "../../dischargeSummary/components/DischargeConfirmationModal";
import DischargeConfirmationPopup from "../../dischargeSummary/components/DischargeConfirmationPopup";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { GB_ZYDUS_USER, NHCX_NAV_USER_IDS } from "../../../../utils/constants";
import { env } from "../../../../EnvironmentConfig";
import AdmissionDetailsDrawer from "./AdmissionDetailsDrawer";
import TransferWardBedDrawer from "./TransferWardBedDrawer";
import TransferDoctorDepartmentDrawer from "./TransferDoctorDepartmentDrawer";
import CreateBill from "../../../opdBilling/components/createBill/CreateBill";
import AddAdvance from "../../../opdBilling/components/advanceDeposit/AddAdvance";
import abhaLogo from "../../../../assets/images/icons/abha.svg";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import usePermission from "../../../../hooks/usePermission";
import { IPD_PRIVILEGES } from "../../../../utils/genxPrivileges";
import { useTodayCaptures } from "../../neoCaptures/hooks/useTodayCaptures";
import { isReceptionistDashboard } from "../../../../utils/receptionistDashboard";

dayjs.extend(customParseFormat);

const RichTextEditor = createRemoteComponent("RichTextEditor");

const hasDischargeRemarks = (remarks) =>
  typeof remarks === "string"
    ? remarks.trim().length > 0
    : !isEmptyRichText(remarks);

const renderDischargeRemarks = (remarks) => {
  if (typeof remarks === "string") {
    return (
      <div style={{ maxWidth: 320, whiteSpace: "pre-wrap" }}>
        {remarks}
      </div>
    );
  }

  return (
    <RichTextEditor
      readOnly={true}
      className={"tooltip-rich-text-editor-readonly"}
      showToolbar={false}
      initialValue={remarks}
    />
  );
};

const normalizeRemarksToPlainText = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value !== "object") return String(value);
  if (typeof value.text === "string") return value.text;
  if (Array.isArray(value)) {
    return value.map(normalizeRemarksToPlainText).filter(Boolean).join("\n");
  }
  if (Array.isArray(value.children)) {
    return value.children.map(normalizeRemarksToPlainText).join("");
  }
  return "";
};

const toComparableValue = (value) =>
  value === null || value === undefined ? "" : String(value).trim();

const firstFilledDischargeValue = (...values) =>
  values.find((value) => {
    if (value === null || value === undefined) return false;
    if (Array.isArray(value) && isEmptyRichText(value)) return false;
    return !(typeof value === "string" && value.trim() === "");
  });

const getDischargeDetailValue = (record = {}, field) => {
  const details = record?.dischargeDetails || {};
  const info = record?.dischargeInfo || {};
  const fieldAliases = {
    dischargeType: ["dischargeType", "dischargeSummaryType"],
    dischargeReason: ["dischargeReason"],
    dischargePriority: ["dischargePriority"],
    plannedDischargeAt: ["plannedDischargeAt"],
    remarks: ["remarks", "dischargeRemarks"],
    postDischargeServices: ["postDischargeServices"],
    opdFollowupPlan: ["opdFollowupPlan"],
    readmissionRiskId: ["readmissionRiskId", "readmissionRisk"],
  };
  const aliases = fieldAliases[field] || [field];
  const values = aliases.flatMap((key) => [
    record?.[key],
    details?.[key],
    info?.[key],
  ]);
  const value = firstFilledDischargeValue(...values);
  if (field === "readmissionRiskId" && typeof value === "object") {
    return value?.id ?? value?.value ?? value?.lookupId;
  }
  return value;
};

const parseDischargeDate = (value) => {
  if (!value) return null;
  if (dayjs.isDayjs(value)) return value;
  const formattedDate = dayjs(value, "DD-MM-YYYY", true);
  if (formattedDate.isValid()) return formattedDate;
  const parsedDate = dayjs(value);
  return parsedDate.isValid() ? parsedDate : null;
};

const parseDischargeTime = (value) => {
  if (!value) return null;
  if (dayjs.isDayjs(value)) return value;
  const formattedTime = dayjs(value, "hh:mm A", true);
  if (formattedTime.isValid()) return formattedTime;
  const parsedTime = dayjs(value);
  return parsedTime.isValid() ? parsedTime : null;
};

const buildPlannedDischargeAtFromForm = (formData = {}) => {
  const dateParsed = parseDischargeDate(formData?.dateOfDischarge);
  if (!dateParsed?.isValid?.()) return null;

  const timeParsed = parseDischargeTime(formData?.timeOfDischarge);
  const combined = timeParsed?.isValid?.()
    ? dateParsed
        .hour(timeParsed.hour())
        .minute(timeParsed.minute())
        .second(0)
        .millisecond(0)
    : dateParsed.second(0).millisecond(0);
  return combined.toISOString();
};

const isSamePlannedDischargeAt = (currentValue, nextValue) => {
  if (!currentValue && !nextValue) return true;
  if (!currentValue || !nextValue) return false;

  const currentDate = dayjs(currentValue);
  const nextDate = dayjs(nextValue);
  if (!currentDate.isValid() || !nextDate.isValid()) {
    return String(currentValue) === String(nextValue);
  }

  return currentDate.isSame(nextDate, "minute");
};

const getAdmittedTimeDisplay = (admittedOn) => {
  if (!admittedOn) return "";

  const parsedUtc = moment.utc(admittedOn);
  if (!parsedUtc.isValid()) return "";

  const hasTime =
    parsedUtc.hours() !== 0 ||
    parsedUtc.minutes() !== 0 ||
    parsedUtc.seconds() !== 0 ||
    parsedUtc.milliseconds() !== 0;

  return hasTime ? moment(admittedOn).format("h:mm A") : "";
};

const SKELETON_ROWS = Array.from({ length: 8 }, (_, index) => ({ id: `loading-${index}` }));

const modalCloseIcon = <TPIcon name="close-square" variant="bold" size={24} />;

const MoreActionsContent = ({
  onCtaClick,
  record,
  title,
  onViewAdmissionDetails,
  onViewDischargeSummary,
  isReceptionistIframe = false,
  onTransferWardBed,
  onTransferDoctorDepartment,
  onCreateBill,
  onAddAdvance,
  isDischargedPatients,
  isDischarged,
  isInPatients,
  billDataByAdmissionId = {},
  hideBillingActions = false,
  showIntimateDischarge = false,
  onIntimateDischarge,
  showInitiateDischarge = false,
  onInitiateDischarge,
  showEditDischargeDetails = false,
  onEditDischargeDetails,
  isIntimateDischargeList = false,
  isDischargePlannedList = false,
  showApproveDischarge = false,
  onApproveDischarge,
  showRevokeApproval = false,
  onRevokeApproval,
  showCancelDischarge = false,
  onCancelDischarge,
  showMarkForResearch = false,
  onMarkForResearch,
}) => {
  const admissionId = record?.admissionId || record?.admission_id;
  const existingBillData = admissionId ? billDataByAdmissionId[admissionId] : null;
  const createBillMenuText = existingBillData ? "Add/Edit Bill" : "Create Bill";
  const handleViewAdmissionDetails = (e) => {
    e.stopPropagation();
    onViewAdmissionDetails?.(record);
  };

  const handleViewDischargeSummaryClick = (e) => {
    e.stopPropagation();
    onViewDischargeSummary?.(record);
  };

  const handleDischargeClick = (e) => {
    e.stopPropagation();
    onCtaClick?.(record);
  };

  const handleTransferWardBed = (e) => {
    e.stopPropagation();
    onTransferWardBed?.(record);
  };

  const handleTransferDoctorDepartment = (e) => {
    e.stopPropagation();
    onTransferDoctorDepartment?.(record);
  };

  const handleMarkForResearch = (e) => {
    e.stopPropagation();
    onMarkForResearch?.(record);
  };

  const handleCreateBill = (e) => {
    e.stopPropagation();
    onCreateBill?.(record);
  };

  const handleAddAdvance = (e) => {
    e.stopPropagation();
    onAddAdvance?.(record);
  };

  const handleIntimateDischargeClick = (e) => {
    e.stopPropagation();
    onIntimateDischarge?.(record);
  };

  const handleInitiateDischargeClick = (e) => {
    e.stopPropagation();
    onInitiateDischarge?.(record);
  };

  const handleEditDischargeDetailsClick = (e) => {
    e.stopPropagation();
    onEditDischargeDetails?.(record);
  };

  return (
    <div className={`more-actions-menu ${tableStyles.menu}`}>
      <div
        onClick={handleViewAdmissionDetails}
        className="more-actions-menu-item cursor-pointer"
      >
        <span className="more-actions-menu-text">View Admission Details</span>
      </div>
      {/* The receptionist iframe hides View Details, which is the only route a
          doctor has into the discharge summary. This restores read access to it
          without exposing the rest of the patient details page. */}
      {isReceptionistIframe && (
        <div
          onClick={handleViewDischargeSummaryClick}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">View Discharge Summary</span>
        </div>
      )}
      {!hideBillingActions ? (
        <>
          <div
            onClick={handleCreateBill}
            className="more-actions-menu-item cursor-pointer"
          >
            <span className="more-actions-menu-text">{createBillMenuText}</span>
          </div>
          <div
            onClick={handleAddAdvance}
            className="more-actions-menu-item cursor-pointer"
          >
            <span className="more-actions-menu-text">Add Advance</span>
          </div>
        </>
      ) : null}
      {isInPatients && !isDischargedPatients && !isDischarged && !isIntimateDischargeList && !isDischargePlannedList && (
        <div
          onClick={handleTransferWardBed}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">Transfer Ward/Bed</span>
        </div>
      )}
      {isInPatients && !isDischargedPatients && !isDischarged && !isIntimateDischargeList && !isDischargePlannedList && (
        <div
          onClick={handleTransferDoctorDepartment}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">
            Cross Consultation
          </span>
        </div>
      )}
      {showMarkForResearch && (
        <div
          onClick={handleMarkForResearch}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">Mark for Research</span>
        </div>
      )}
      {!isDischargedPatients && !isDischarged && title && (
        <div
          onClick={handleDischargeClick}
          className="more-actions-menu-item cursor-pointer"
        >
          {/* <img src={newIcons.dischargedPatientsSc} alt="dischargedPatientsSc" className="more-actions-menu-icon" /> */}
          <span className="more-actions-menu-text">{title}</span>
        </div>
      )}
      {showIntimateDischarge &&
        isInPatients &&
        !isDischargedPatients &&
        !isDischarged &&
        !record?.isIntimateDischarged && (
          <div
            onClick={handleIntimateDischargeClick}
            className="more-actions-menu-item cursor-pointer"
          >
            <span className="more-actions-menu-text">Intimate Discharge</span>
          </div>
        )}
      {/* MAHE v2 (contract v0.5 §2.1) — the doctor's single fit-for-discharge action; replaces
          the legacy mark-intimation flow for MAHE (§4b: intimation is GenX→TP only there). */}
      {showInitiateDischarge && (
        <div
          onClick={handleInitiateDischargeClick}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">Intimate Discharge</span>
        </div>
      )}
      {showEditDischargeDetails && (
        <div
          onClick={handleEditDischargeDetailsClick}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">Edit discharge details</span>
        </div>
      )}
      {showApproveDischarge && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onApproveDischarge?.(record);
          }}
          className="more-actions-menu-item cursor-pointer"
        >
          <span className="more-actions-menu-text">Approve Discharge Summary</span>
        </div>
      )}
      {showRevokeApproval && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onRevokeApproval?.(record);
          }}
          className={`more-actions-menu-item cursor-pointer ${tableStyles.danger}`}
        >
          <span className="more-actions-menu-text">Revoke Approval</span>
        </div>
      )}
      {showCancelDischarge && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onCancelDischarge?.(record);
          }}
          className={`more-actions-menu-item cursor-pointer ${tableStyles.danger}`}
        >
          <span className="more-actions-menu-text">Cancel Discharge</span>
        </div>
      )}
    </div>
  );
};

const PatientsTable = ({
  data,
  loading,
  error,
  onChange,
  onViewDetails,
  loadingMore,
  hasMore,
  lastElementRef,
  filterParams,
  isDischargedPatients = false,
  fetchParams = {},
  isInPatients = false,
  isDischargeQueue = false,
  isIntimateDischargeList = false,
  // v0.8 — the Discharge Planned tab (GenX's pre-discharge-planning bucket): rows here are
  // already planned/intimated, so it behaves like the intimate list (no Initiate, no transfers)
  // while still allowing Edit Discharge Details on TP-initiated rows.
  isDischargePlannedList = false,
  billingByAdmissionId = {},
  billDataByAdmissionId = {},
  billingLoading = false,
  tableFilters,
}) => {
  const dispatch = useDispatch();
  const { captures: voiceCaptures } = useTodayCaptures();
  const { capturePatientIds, captureInfoMap } = useMemo(() => {
    const ids = new Set();
    const infoMap = new Map();
    voiceCaptures.forEach((c) => {
      if (c.patientUniqueId > 0 && !c.review) {
        const pid = Number(c.patientUniqueId);
        ids.add(pid);
        if (!infoMap.has(pid)) {
          const modules = [];
          const dOut = c.rawEncounter?.digitizedOutput || {};
          if (dOut.ASSESSMENTS) modules.push("Assessment");
          if (dOut.PROGRESS_NOTES) modules.push("Progress Notes");
          if (dOut.CONSULTANT_NOTES) modules.push("Consultant Notes");
          if (dOut.OT_NOTES) modules.push("OT Notes");
          if (dOut.CROSS_REFERRAL) modules.push("Cross Referral");
          if (dOut.DISCHARGE_SUMMARY) modules.push("Discharge Summary");
          infoMap.set(pid, { time: c.time, modules });
        }
      }
    });
    return { capturePatientIds: ids, captureInfoMap: infoMap };
  }, [voiceCaptures]);
  const [userId, setUserId] = useState(null);
  const [warningModalOpen, setWarningModalOpen] = useState(null);
  const [confirmPopupOpen, setConfirmPopupOpen] = useState(null);
  const [isDischargeSubmitting, setIsDischargeSubmitting] = useState(false);
  const dischargeLockRef = useRef(false);
  const isZydusUserAccessableFromGB = useFeatureIsOn(GB_ZYDUS_USER);
  const [transferDrawerOpen, setTransferDrawerOpen] = useState(false);
  const [patientForTransfer, setPatientForTransfer] = useState(null);
  const [doctorDeptDrawerOpen, setDoctorDeptDrawerOpen] = useState(false);
  const [patientForDoctorDept, setPatientForDoctorDept] = useState(null);
  const [reasonAction, setReasonAction] = useState(null);
  const [reasonText, setReasonText] = useState("");
  const [markForResearchModal, setMarkForResearchModal] = useState(null);
  const [researchNameInput, setResearchNameInput] = useState("");
  const [researchNameOptions, setResearchNameOptions] = useState([]);
  const canApproveDischarge = usePermission(IPD_PRIVILEGES.DS_APPROVE);
  const canRevokeDischarge = usePermission(IPD_PRIVILEGES.DS_REVOKE);
  const canCancelDischarge = usePermission(IPD_PRIVILEGES.DS_CANCEL);
  const canFinalizeDischarge = usePermission(IPD_PRIVILEGES.DISCHARGE_FINALIZE);

  // Inside the Kea receptionist iframe the patient details page is out of scope,
  // so every route into it is removed from this listing.
  const isReceptionistIframe = isReceptionistDashboard();
  const navigate = useNavigate();

  // Where the print-preview's back arrow should return to. Patient details is
  // hidden from the receptionist, so it cannot be the fallback here.
  const listReturnPath = isDischargedPatients
    ? "/ipd/dischargedPatients"
    : isDischargeQueue
    ? "/ipd/approveToDischagePatients"
    : isIntimateDischargeList
    ? "/ipd/intimate-discharge"
    : isDischargePlannedList
    ? "/ipd/discharge-planned"
    : "/ipd/inPatients";

  // MoreActionsContent is given record={record?.patientData}, so the callback
  // already receives the patient object itself.
  const handleViewDischargeSummary = (patientData) => {
    setOpenMoreActionsPopover(null);
    navigate("/ipd/discharge-summary/preview", {
      state: {
        patientDetails: patientData,
        returnTo: listReturnPath,
      },
    });
  };

  const isZydusHospital =
    getTokenData()?.hospital_business_id == env.zydus_business_id;
  const izZydusUser = isZydusHospital && isZydusUserAccessableFromGB;
  const isGenxIntegratedHospital = isGenxIntegratedIpdHospital();
  const isMaheHospital = isMaheIpd();

  // "Intimate Discharge" retired for Zydus too (was Zydus-only); MAHE never had it
  // (contract v0.5 §4b — intimation is GenX→TP only there; the BE answers 409
  // INTIMATION_OWNED_BY_GENX). MAHE gets "Initiate Discharge" instead (§2.1).
  const showIntimateDischargeMenu = false;

  useEffect(() => {
    const { user_id } = getTokenData();
    const genxUserId = getGenxAccessTokenData()?.userId;
    setUserId(isGenxIntegratedIpdHospital() && genxUserId ? genxUserId : user_id);
  }, []);

  /**
   * "Am I the admitting doctor?" for a GenX-sourced admission.
   *
   * The row's `doctorId` is the admission's `admittingDoctorId`, which GenX keys on **`empId`**
   * (e.g. 164) — NOT the token's `userId` (e.g. 146), and certainly not the TP `user_id` (1031).
   * Comparing against `userId` alone silently answers "no" for the real admitting consultant, which
   * is what hid their actions. Match on BOTH ids, exactly as Pm-IPD's `requirePrimaryConsultant`
   * does (it accepts `claims.userId` or `claims.empId`).
   */
  const genxSelfIds = useMemo(() => {
    if (!isGenxIntegratedHospital) return [];
    const claims = getGenxAccessTokenData();
    return [claims?.userId, claims?.empId]
      .filter((v) => v !== undefined && v !== null && `${v}` !== "")
      .map(String);
  }, [isGenxIntegratedHospital]);

  const { fetchData } = usePatientsData();
  const [openMoreActionsPopover, setOpenMoreActionsPopover] = useState(null);
  const [apiToCall, setApiToCall] = useState("");
  const dischargeConfirmationModalRef = useRef(null);
  const [admissionDetailsDrawerOpen, setAdmissionDetailsDrawerOpen] = useState(false);
  const [selectedPatientForAdmissionDetails, setSelectedPatientForAdmissionDetails] = useState(null);
  const [createBillDrawer, setCreateBillDrawer] = useState(false);
  const [addAdvanceDrawer, setAddAdvanceDrawer] = useState(false);
  const [selectedPatientForBilling, setSelectedPatientForBilling] = useState(null);
  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const showHideMoreActionPopover = (recordId) => {
    setOpenMoreActionsPopover((prev) => (prev === recordId ? null : recordId));
  };

  const handleMarkPatientAsDischarged = (record) => {
    setWarningModalOpen(record);
    setApiToCall("markPatientAsDischarged");
  };

  const dischargePatient = async () => {
    if (dischargeLockRef.current) return;
    dischargeLockRef.current = true;
    setIsDischargeSubmitting(true);
    const admissionId = warningModalOpen?.admissionId;
    if (!admissionId) {
      message.warning("Admission ID is missing. Please try again.");
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
      return;
    }
    try {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      await dispatch(
        markPatientAsDischarged({
          admissionId,
          ...(confirmPopupOpen || {}),
        })
      ).unwrap();
      message.success("Patient discharged successfully");
      setApiToCall("");
      setOpenMoreActionsPopover(null);
      fetchData(fetchParams);
    } catch (err) {
      // D-008: friendly 409 mapping is applied here in the IPD scope, not in the global
      // axios interceptor. v0.6 backstop: DISCHARGE_OWNED_BY_GENX (the action is hidden for
      // MAHE anyway, so this fires only for legacy-hospital conflicts or gate disagreements).
      message.warning(ipdActionErrorMessage(err, "Patient discharged failed"));
    } finally {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
    }
  };

  const handleMarkIntimationDischarge = (record) => {
    setWarningModalOpen(record);
    setApiToCall("markIntimationDischarge");
  };

  const handleInitiateDischarge = (record) => {
    setWarningModalOpen(record);
    setApiToCall("initiateDischarge");
  };

  const handleEditDischargeDetails = (record) => {
    setWarningModalOpen(record);
    setApiToCall("updateDischargeDetails");
  };

  const intimateDischargePatient = async () => {
    if (dischargeLockRef.current) return;
    dischargeLockRef.current = true;
    setIsDischargeSubmitting(true);
    const admissionId = warningModalOpen?.admissionId;
    if (!admissionId) {
      message.warning("Admission ID is missing. Please try again.");
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
      return;
    }
    const dateOfDischargeVal = confirmPopupOpen?.dateOfDischarge;
    const timeOfDischargeVal = confirmPopupOpen?.timeOfDischarge;
    const dateParsed = dayjs.isDayjs(dateOfDischargeVal)
      ? dateOfDischargeVal
      : dayjs(dateOfDischargeVal, "DD-MM-YYYY", true);
    const timeParsed = dayjs.isDayjs(timeOfDischargeVal)
      ? timeOfDischargeVal
      : dayjs(timeOfDischargeVal, "hh:mm A", true);
    if (!dateParsed.isValid() || !timeParsed.isValid()) {
      message.warning("Invalid date or time. Please try again.");
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
      return;
    }
    try {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      const result = await dispatch(
        markIntimationDischarge({
          admissionId,
          dateOfIntimationDischarge: dateParsed.format("DD-MM-YY"),
          timeOfIntimationDischarge: timeParsed.format("HH:mm"),
          revert: false,
        })
      ).unwrap();
      message.success(
        result?.message ||
          "Patient discharge intimation status updated successfully."
      );
      setApiToCall("");
      setOpenMoreActionsPopover(null);
      fetchData(fetchParams);
    } catch (err) {
      // INTIMATION_OWNED_BY_GENX (contract v0.5 §4b) maps to friendly copy here; the action is
      // hidden for MAHE anyway, so this only fires if the BE gate and the FE gate ever disagree.
      message.warning(ipdActionErrorMessage(err, "Intimate discharge failed"));
    } finally {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
    }
  };

  /**
   * MAHE v0.7 — submit the doctor's fit-for-discharge decision and GenX nurse-planning fields.
   * The list is refetched after success; bucket placement comes from the refreshed BE response.
   */
  const initiateDischargePatient = async () => {
    if (dischargeLockRef.current) return;
    dischargeLockRef.current = true;
    setIsDischargeSubmitting(true);
    const admissionId = warningModalOpen?.admissionId;
    if (!admissionId) {
      message.warning("Admission ID is missing. Please try again.");
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
      return;
    }
    // Planned discharge date/time are OPTIONAL on initiate (contract v0.5 §2.1
    // `plannedDischargeAt`) — send ISO when both parse, omit otherwise.
    const plannedDischargeAt = buildPlannedDischargeAtFromForm(confirmPopupOpen);
    try {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      const result = await dispatch(
        initiateDischarge({
          admissionId,
          dischargeType: confirmPopupOpen?.dischargeType,
          dischargeReason: confirmPopupOpen?.dischargeReason,
          dischargePriority: confirmPopupOpen?.dischargePriority,
          plannedDischargeAt,
          remarks: confirmPopupOpen?.dischargeRemarks,
          postDischargeServices: confirmPopupOpen?.postDischargeServices,
          opdFollowupPlan: confirmPopupOpen?.opdFollowupPlan,
          readmissionRiskId: confirmPopupOpen?.readmissionRiskId,
        })
      ).unwrap();
      // Pm-IPD returns `genxNotified` (§1.1 is best-effort — an unreachable GenX never fails
      // the initiate; the queue moves either way). Absent field ⇒ treat as notified.
      const genxNotified =
        result?.genxNotified ?? result?.data?.genxNotified;
      if (genxNotified === false) {
        message.info(
          "Discharge initiated. The hospital system will be notified for discharge planning."
        );
      } else {
        message.success("Discharge initiated successfully");
      }
      setApiToCall("");
      setOpenMoreActionsPopover(null);
      fetchData(fetchParams);
    } catch (err) {
      message.warning(ipdActionErrorMessage(err, "Intimate discharge failed"));
    } finally {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
    }
  };

  const updateDischargeDetailsPatient = async () => {
    if (dischargeLockRef.current) return;
    dischargeLockRef.current = true;
    setIsDischargeSubmitting(true);

    const sourceRecord = warningModalOpen || {};
    const admissionId =
      sourceRecord?.admissionId ||
      sourceRecord?.admission_id ||
      sourceRecord?.admissionDetails?.id ||
      sourceRecord?.admission?.id;
    const patientId = getPatientIdFromRecord(sourceRecord);
    if (!admissionId || !patientId) {
      message.warning("Patient or admission ID is missing. Please try again.");
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
      return;
    }

    const formData = confirmPopupOpen || {};
    const nextDischargeType =
      formData?.dischargeType || formData?.dischargeSummaryType || "";
    const currentDischargeType =
      getDischargeDetailValue(sourceRecord, "dischargeType") || "";
    const nextRemarks = normalizeRemarksToPlainText(
      formData?.remarks ?? formData?.dischargeRemarks
    );
    const currentRemarks = normalizeRemarksToPlainText(
      getDischargeDetailValue(sourceRecord, "remarks")
    );
    const nextPostDischargeServices =
      confirmPopupOpen?.postDischargeServices || "";
    const nextOpdFollowupPlan = confirmPopupOpen?.opdFollowupPlan || "";
    const nextReadmissionRiskId = confirmPopupOpen?.readmissionRiskId ?? null;
    const nextPlannedDischargeAt =
      buildPlannedDischargeAtFromForm(formData);
    const payload = {
      admissionId,
      patientId,
      dischargeType: nextDischargeType,
      dischargeReason: formData?.dischargeReason,
      dischargePriority: formData?.dischargePriority,
      plannedDischargeAt: nextPlannedDischargeAt,
      remarks: nextRemarks,
      postDischargeServices: nextPostDischargeServices,
      opdFollowupPlan: nextOpdFollowupPlan,
      readmissionRiskId: nextReadmissionRiskId,
    };

    const hasChanges =
      toComparableValue(currentDischargeType) !==
        toComparableValue(nextDischargeType) ||
      toComparableValue(getDischargeDetailValue(sourceRecord, "dischargeReason")) !==
        toComparableValue(formData?.dischargeReason) ||
      toComparableValue(getDischargeDetailValue(sourceRecord, "dischargePriority")) !==
        toComparableValue(formData?.dischargePriority) ||
      !isSamePlannedDischargeAt(
        getDischargeDetailValue(sourceRecord, "plannedDischargeAt"),
        nextPlannedDischargeAt
      ) ||
      toComparableValue(currentRemarks) !== toComparableValue(nextRemarks) ||
      toComparableValue(
        getDischargeDetailValue(sourceRecord, "postDischargeServices")
      ) !== toComparableValue(nextPostDischargeServices) ||
      toComparableValue(getDischargeDetailValue(sourceRecord, "opdFollowupPlan")) !==
        toComparableValue(nextOpdFollowupPlan) ||
      toComparableValue(getDischargeDetailValue(sourceRecord, "readmissionRiskId")) !==
        toComparableValue(nextReadmissionRiskId);

    if (!hasChanges) {
      message.info("No discharge detail changes to save.");
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      setApiToCall("");
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
      return;
    }

    try {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      const result = await dispatch(updateDischargeDetails(payload)).unwrap();
      message.success(
        result?.message ||
          result?.data?.message ||
          "Discharge details updated successfully"
      );
      setApiToCall("");
      setOpenMoreActionsPopover(null);
      fetchData(fetchParams);
    } catch (err) {
      message.warning(
        ipdActionErrorMessage(err, "Edit discharge details failed")
      );
    } finally {
      dischargeConfirmationModalRef?.current?.clearFormData();
      setConfirmPopupOpen(null);
      setWarningModalOpen(null);
      dischargeLockRef.current = false;
      setIsDischargeSubmitting(false);
    }
  };

  const handleTransferWardBed = (record) => {
    setOpenMoreActionsPopover(null);
    setPatientForTransfer(record);
    setTransferDrawerOpen(true);
  };

  const handleTransferDoctorDepartment = (record) => {
    setOpenMoreActionsPopover(null);
    setPatientForDoctorDept(record);
    setDoctorDeptDrawerOpen(true);
  };

  const handleCreateBill = (record) => {
    setOpenMoreActionsPopover(null);
    setSelectedPatientForBilling(record);
    setCreateBillDrawer(true);
  };

  const handleCreateBillDrawer = () => {
    setCreateBillDrawer(false);
    setSelectedPatientForBilling(null);
  };

  const handleBillCreated = (admissionId) => {
    if (admissionId) {
      dispatch(fetchBillingByAdmissionIds({ admissionIds: [admissionId] }));
    }
  };

  const handleAddAdvance = (record) => {
    setOpenMoreActionsPopover(null);
    setSelectedPatientForBilling(record);
    setAddAdvanceDrawer(true);
  };

  const handleAddAdvanceDrawer = () => {
    setAddAdvanceDrawer(false);
    setSelectedPatientForBilling(null);
  };

  const showHideBackModal = () => {
    setIsBackModalOpen(!isBackModalOpen);
  };

  const applyWardTransferLocally = (payload) => {
    if (!payload?.patientId) return;
    const patientData = patientForTransfer || {};
    const updatedPatientData = {
      ...patientData,
      ward: {
        ...(patientData?.ward || {}),
        id: payload.wardId,
        title: payload.wardName,
      },
      room: {
        ...(patientData?.room || {}),
        id: payload.roomId,
        title: payload.roomName,
      },
    };

    dispatch(
      updatePatientInList({
        patientId: payload.patientId,
        updates: {
          ward: payload.wardName || updatedPatientData?.ward?.title,
          room: payload.roomName || updatedPatientData?.room?.title,
          bedNumber: payload.roomName || updatedPatientData?.room?.title,
        },
        patientDataUpdates: updatedPatientData,
      })
    );
  };

  const applyDoctorTransferLocally = (payload) => {
    if (!payload?.patientId) return;
    const patientData = patientForDoctorDept || {};
    const updatedPatientData = {
      ...patientData,
      doctor: {
        ...(patientData?.doctor || {}),
        id: payload.doctorId,
        name: payload.doctorName,
        speciality: payload.departmentName,
      },
      departmentName: payload.departmentName,
    };

    dispatch(
      updatePatientInList({
        patientId: payload.patientId,
        updates: {
          doctorName: payload.doctorName,
        },
        patientDataUpdates: updatedPatientData,
      })
    );
  };

  const handleWarningModalClose = () => {
    setWarningModalOpen(null);
    setApiToCall("");
  };

  const showConfirmPopup = (data) => {
    setConfirmPopupOpen(data);
  };

  const getPatientIdFromRecord = (record = {}) =>
    record?.details?.id ||
    record?.patientId ||
    record?.patient_id ||
    record?.patientDetails?.id;

  const handleApproveDischargeSummary = async (record) => {
    try {
      await dispatch(
        approveDischargeSummary({
          admissionId: record?.admissionId || record?.admission_id,
          patientId: getPatientIdFromRecord(record),
        })
      ).unwrap();
      message.success("Discharge summary approved");
      setOpenMoreActionsPopover(null);
      fetchData(fetchParams);
    } catch (error) {
      message.warning(
        ipdActionErrorMessage(error, "Approve discharge summary failed")
      );
    }
  };

  const openReasonAction = (type, record) => {
    setReasonAction({ type, record });
    setReasonText("");
    setOpenMoreActionsPopover(null);
  };

  const submitReasonAction = async () => {
    if (!reasonAction) return;
    if (reasonAction.type === "cancel" && !reasonText.trim()) {
      message.warning("Reason is required.");
      return;
    }
    const payload = {
      admissionId:
        reasonAction.record?.admissionId || reasonAction.record?.admission_id,
      patientId: getPatientIdFromRecord(reasonAction.record),
      reason: reasonText.trim(),
    };
    try {
      if (reasonAction.type === "revoke") {
        await dispatch(revokeDischargeSummary(payload)).unwrap();
        message.success("Approval revoked");
      } else {
        await dispatch(cancelDischarge(payload)).unwrap();
        message.success("Discharge cancelled");
      }
      setReasonAction(null);
      setReasonText("");
      fetchData(fetchParams);
    } catch (error) {
      message.warning(ipdActionErrorMessage(error, "Action failed"));
    }
  };

  const openMarkForResearch = (record) => {
    setMarkForResearchModal({ record });
    setResearchNameInput("");
    setOpenMoreActionsPopover(null);
    ApiResearchDashboard.getResearchList({ page: 1, limit: 100 })
      .then((data) => {
        const names = Array.from(
          new Set((data?.data || []).map((r) => r?.researchName).filter(Boolean))
        );
        setResearchNameOptions(names.map((name) => ({ value: name })));
      })
      .catch(() => setResearchNameOptions([]));
  };

  const submitMarkForResearch = async () => {
    if (!markForResearchModal) return;
    if (!researchNameInput.trim()) {
      message.warning("Research Name is required.");
      return;
    }
    const record = markForResearchModal.record;
    const payload = {
      admissionId: record?.admissionId || record?.admission_id,
      patientId: getPatientIdFromRecord(record),
      researchName: researchNameInput.trim(),
    };
    try {
      await dispatch(markForResearch(payload)).unwrap();
      message.success("Marked for research");
      setMarkForResearchModal(null);
      setResearchNameInput("");
    } catch (error) {
      message.warning(ipdActionErrorMessage(error, "Mark for research failed"));
    }
  };

  const columns = [
    {
      title: "#",
      dataIndex: "srno",
      key: "srno",
      className: "col-sno fs-14",
      render: (text, record, index) => (
        <div>
          <span>{index + 1}</span>
        </div>
      ),
    },
    {
      title: "PATIENT DETAILS",
      dataIndex: "patientName",
      key: "patientName",
      className: "col-patient-details",
      render: (text, record) => {
        const details = record?.patientData?.details || {};
        const abhaId = details?.abha_address || "";
        const abhaRegistrationNumber =
          details?.abha_number || "";
        const showAbhaLogo =
          !!String(abhaId).trim() && !!String(abhaRegistrationNumber).trim();
        const demographics = patientDemographics(record?.gender, record?.age);
        return (
          <DataCell
            className="ipd-patient-cell"
            primary={
            <>
            <span
              className={isReceptionistIframe ? "" : "text-primary cursor-pointer"}
              title={record?.patientName}
              onClick={
                isReceptionistIframe
                  ? undefined
                  : () => onViewDetails(record?.patientData)
              }
            >
              {record?.patientName}
              {showAbhaLogo && (
                <img
                  src={abhaLogo}
                  alt="ABHA"
                  style={{
                    height: 16,
                    width: 16,
                    marginLeft: 4,
                    verticalAlign: "middle",
                  }}
                />
              )}
            </span>
            {demographics && <span className="ipd-patient-demographics"> ({demographics})</span>}
            </>
            }
          />
        );
      },
    },
    {
      title: "Contact",
      dataIndex: "contactNumber",
      key: "contactNumber",
      className: "col-contact",
      render: (text, record) => (
        <div className="contact-cell">
          <span>{record.contactNumber || "-"}</span>
          {record?.referral ? <Referral /> : null}
        </div>
      ),
    },
    {
      title: isGenxIntegratedIpdHospital()
        ? "Admission No / MRN No"
        : "Admission Id",
      dataIndex: "admissionNo",
      key: "admissionNo",
      className: "col-patient-id",
      render: (text, record) => {
        const admissionId =
          record?.admissionId ||
          record?.patientData?.admissionId ||
          record?.patientData?.admission_id;
        const billingStatus = admissionId ? billingByAdmissionId[admissionId] : null;
        const renderBillingTag = () => {
          if (billingLoading && !billingStatus) {
            return <Skeleton.Input active size="small" style={{ width: 70, minWidth: 70, display: "inline-block", verticalAlign: "middle" }} />;
          }
          if (billingStatus === "billed") {
            return <Tag color="green">Billed</Tag>;
          }
          if (billingStatus === "unbilled") {
            return <Tag color="orange">Unbilled</Tag>;
          }
          return null;
        };
        return (
          <>
            {isGenxIntegratedIpdHospital() ? (
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", flexWrap: "nowrap", gap: 8 }}>
                <div>
                  <div>{record?.admissionNo || ""}</div>
                  <small>{record?.mrno}</small>
                </div>
                {/* <div style={{ flexShrink: 0 }}>{renderBillingTag()}</div> */}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", flexWrap: "nowrap", gap: 6 }}>
                <div>{record?.admissionId || ""}</div>
                {(() => {
                  const pid = Number(
                    record?.patientData?.details?.id ||
                      record?.patientData?.patientId ||
                      record?.patientId
                  );
                  if (!capturePatientIds.has(pid)) return null;
                  const info = captureInfoMap.get(pid);
                  return (
                    <Tooltip
                      title={
                        <div style={{ padding: "2px 0" }}>
                          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Tatva Pendant capture available</div>
                          {info?.time && (
                            <div style={{ fontSize: 11, opacity: 0.7, marginBottom: 6 }}>Captured at {info.time}</div>
                          )}
                          {info?.modules?.length > 0 && (
                            <>
                              <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.5px", opacity: 0.5, marginBottom: 3 }}>Capture details</div>
                              <ul style={{ margin: 0, paddingLeft: 14, fontSize: 12 }}>
                                {info.modules.map((m, mi) => (
                                  <li key={mi} style={{ lineHeight: 1.5 }}>{m}</li>
                                ))}
                              </ul>
                            </>
                          )}
                        </div>
                      }
                      placement="top"
                      color="#171725"
                      overlayInnerStyle={{ color: "#fff" }}
                    >
                      <span
                        style={{
                          display: "inline-block",
                          width: 14,
                          height: 14,
                          flexShrink: 0,
                          cursor: "pointer",
                          background: "linear-gradient(91deg, #d565ea 3.04%, #673aac 66.74%, #1a1994 130.45%)",
                          mask: 'url("https://pmdoctorportal.tatvacare.in/tp-icons/rounded/bulk/ai/ai-audio.svg") center/contain no-repeat',
                          WebkitMask:
                            'url("https://pmdoctorportal.tatvacare.in/tp-icons/rounded/bulk/ai/ai-audio.svg") center/contain no-repeat',
                        }}
                      />
                    </Tooltip>
                  );
                })()}
              </div>
            )}
          </>
        );
      },
    },
    {
      title: <span className="ipd-column-heading">Ward/Bed No{tableFilters?.showWardFilter && <FilterDropdown iconOnly title="Filter by Wards" placeholder="All Wards" items={tableFilters.wards} selectedItems={tableFilters.selectedWards} onFilterChange={tableFilters.onWardFilterChange} searchPlaceholder="Search by ward name" />}</span>,
      dataIndex: "ward",
      key: "ward",
      className: "col-ward-bed",
      render: (text, record) => {
        const ward = record?.ward;
        const room = record?.room;
        const wardBedText = ward || room ? `${ward || "-"} / ${room || "-"}` : "-";

        return (
          <div title={wardBedText}>
            <span>{wardBedText}</span>
          </div>
        );
      },
    },
    {
      title: <span className="ipd-column-heading">Admitting Doctor{tableFilters?.showDoctorFilter && <FilterDropdown iconOnly title="Filter by Doctors" placeholder="All Doctors" items={tableFilters.doctors} formatName={withDr} selectedItems={tableFilters.selectedDoctors} onFilterChange={tableFilters.onDoctorFilterChange} searchPlaceholder="Search by doctor's name" />}</span>,
      dataIndex: "doctorName",
      key: "doctorName",
      className: "col-admitting-doctor",
      render: (text, record) => (
        <div title={withDr(record.doctorName)}>
          <span>{withDr(record.doctorName)}</span>
        </div>
      ),
    },
    {
      title: "Admitted On",
      dataIndex: "admittedOn",
      key: "admittedOn",
      className: "col-admitted-on",
      sortDirections: ["descend", "ascend", "descend"],
      sortIcon: (props) => <IpdSortIcon {...props} />,
      defaultSortOrder: "descend",
      sorter: (a, b) => {
        const aDate = moment(a.admittedOn).valueOf();
        const bDate = moment(b.admittedOn).valueOf();
        return aDate - bDate;
      },
      render: (text, record) => {
        const dateTime = moment(record.admittedOn);
        const time = getAdmittedTimeDisplay(record.admittedOn);
        return (
          <div className="admitted-on-cell">
            <span>{dateTime.format("DD-MM-YYYY")}</span>
            {time ? <small>{time}</small> : null}
          </div>
        );
      },
    },
    ...(isDischargedPatients
      ? [
          {
            title: "Discharged On",
            dataIndex: "dischargedAt",
            key: "dischargedAt",
            className: "col-discharged-on",
            sortDirections: ["descend", "ascend", "descend"],
      sortIcon: (props) => <IpdSortIcon {...props} />,
            defaultSortOrder: "descend",
            sorter: (a, b) => {
              const aDate = moment(a.dischargedAt).valueOf();
              const bDate = moment(b.dischargedAt).valueOf();
              return aDate - bDate;
            },
            render: (text, record) => {
              const dateTime = moment(record.dischargedAt);
              return <div>{dateTime.format("DD-MM-YYYY")}</div>;
            },
          },
          {
            title: "Discharge Type",
            dataIndex: "dischargeType",
            key: "dischargeType",
            className: "col-discharged-on",
            sortDirections: ["descend", "ascend", "descend"],
      sortIcon: (props) => <IpdSortIcon {...props} />,
            defaultSortOrder: "descend",
            sorter: (a, b) => {
              const aDate = moment(a.dischargeType).valueOf();
              const bDate = moment(b.dischargeType).valueOf();
              return aDate - bDate;
            },
            render: (text, record) => {
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span>{record.dischargeType || "Normal"}</span>
                  {hasDischargeRemarks(record.dischargeRemarks) ? (
                    <Popover
                      title={"Additional Remarks"}
                      placement="bottomRight"
                      content={renderDischargeRemarks(record.dischargeRemarks)}
                    >
                      <i
                        className="icon-info fs-16"
                        style={{ cursor: "pointer", color: "#A2A2A8" }}
                      />
                    </Popover>
                  ) : null}
                </div>
              );
            },
          },
        ]
      : []),
    {
      // Without the View Details button the column only holds the overflow menu,
      // which needs no column heading and very little width.
      title: isReceptionistIframe ? "" : "Action",
      key: "action",
      fixed: "right",
      className: isReceptionistIframe ? "col-action col-action-compact" : "col-action",
      render: (_, record, index) => {
        const isAdmittingDoctor = isGenxIntegratedHospital
          ? genxSelfIds.includes(String(record?.doctorId))
          : String(record?.doctorId) === String(userId);
        /**
         * v0.6.2 — Approve/Revoke visibility keys on the SUMMARY's workflow status
         * (`dsStatus`, joined per-row by Pm-IPD; absent ⇒ Draft). The old check compared the
         * legacy dischargeApprovalInfo BOOLEAN to the string "approved" (never true), and the
         * intimation-keyed queue no longer receives that legacy field at all — so Approve
         * stayed visible after approval and Revoke never appeared.
         */
        const rowDsStatus = String(
          record?.dsStatus || record?.patientData?.dsStatus || ""
        )
          .replace(/\s+/g, "")
          .toLowerCase();
        const isApproved = rowDsStatus === "approved";
        // const isAdmittingDoctor = true;
        /**
         * NOTE: the "no action on InPatients" rule is **Zydus-only** (`izZydusUser`), not
         * "any GenX-integrated hospital". `isGenxIntegratedIpdHospital()` is
         * `isZydus() || isMaheIpd()`, so gating on it also swallowed MAHE and left the
         * junior-doctor approval-send branch unreachable — which is why a MAHE junior doctor
         * had no way to send a discharge summary for approval.
         */
        /**
         * Contract v0.6 (2026-07-21) — TP performs NO discharge for MAHE: the "Discharge
         * Patient" action is removed everywhere (in-patients AND the discharge-queue list).
         * Discharge is triggered from GenX only; their /discharge callback moves the patient to
         * Discharged Patients. Pm-IPD backstops with 409 DISCHARGE_OWNED_BY_GENX.
         *
         * Default for all tenants: CTA stays hidden (`actionObj = null`).
         * Isolated allowlist only: users in NHCX_NAV_USER_IDS get "Discharge Patient" on
         * In-Patients via the existing mark-discharged handlers. Does not restore hospital-wide
         * or MAHE/Zydus GenX discharge rules.
         */
        const tpUserId = Number(getTokenData()?.user_id);
        const showAllowlistedDischargePatient =
          NHCX_NAV_USER_IDS.includes(tpUserId)
          && isInPatients
          && !isDischargedPatients
          && !isIntimateDischargeList
          && !isDischargePlannedList
          && !isDischargeQueue
          && !record?.isDischarged
          && !record?.patientData?.isDischarged;
        const actionObj = showAllowlistedDischargePatient
          ? {
              title: "Discharge Patient",
              onCtaClick: handleMarkPatientAsDischarged,
            }
          : null;
        /**
         * MAHE v2 "Initiate Discharge" (contract v0.5 §2.1) — the doctor's single
         * fit-for-discharge action. Product decision 2026-07-20: offered to BOTH the junior
         * doctor (the non-admitting branch, same complement the DS send-for-approval uses) AND
         * the admitting doctor — so unlike "Discharge Patient" (admitting-only) there is no
         * doctor-id gate here; the MAHE InPatients list is already scoped to the logged-in
         * doctor's patients, and Pm-IPD re-enforces authorization server-side.
         * Hidden once the discharge flow has started: v0.6 moves the state to INTIMATED
         * right on initiate (the queue move is TP-local now), so the dischargeState !== NONE
         * check hides the action immediately after success; `dischargeInitiatedAt` covers any
         * BE that records the initiation without the state move.
         */
        const rowDischargeState = String(
          record?.dischargeState || record?.patientData?.dischargeState || "NONE"
        ).toUpperCase();
        const rowDischargeStateCompact = rowDischargeState.replace(/[\s_-]/g, "");
        const rowDischargeStateLocked = [
          "BILLINGCLEARED",
          "CLEARED",
          "DISCHARGED",
          "FINALLYDISCHARGED",
        ].includes(rowDischargeStateCompact);
        /**
         * Contract v0.6 §2.1 — once GenX reports BILLING/CLEARED the DS locks: approve and
         * revoke disappear from the discharge-queue row menu (print only from here). Pm-IPD
         * backstops with 409 DS_LOCKED_BILLING_CLEARED if the gates ever disagree.
         */
        // TODO(v0.6): confirm the list payload's field for billing-clear once Pm-IPD ships it —
        // coded to `billingCleared` at the admission root (mirroring the DS payload).
        const rowBillingCleared =
          isMaheHospital &&
          !!(
            record?.billingCleared ||
            record?.workflow?.billingCleared ||
            record?.patientData?.billingCleared ||
            record?.patientData?.workflow?.billingCleared
          );
        const rowFinallyDischarged = !!(
          record?.finallyDischarged ||
          record?.workflow?.finallyDischarged ||
          record?.patientData?.finallyDischarged ||
          record?.patientData?.workflow?.finallyDischarged ||
          record?.isDischarged ||
          record?.patientData?.isDischarged
        );
        const rowDischargeInitiated = !!(
          record?.dischargeInitiatedAt ||
          record?.patientData?.dischargeInitiatedAt ||
          record?.isIntimateDischarged ||
          record?.patientData?.isIntimateDischarged ||
          (rowDischargeState && rowDischargeState !== "NONE")
        );
        const showInitiateDischargeAction =
          isMaheHospital &&
          isInPatients &&
          !isDischargedPatients &&
          !record?.isDischarged &&
          !isIntimateDischargeList &&
          // v0.8 — never in the Discharge Planned tab: every row there is already planned.
          !isDischargePlannedList &&
          rowDischargeState === "NONE" &&
          !record?.patientData?.clearanceIntimation &&
          // §2.1 — hides the action in the initiated-but-not-yet-INTIMATED window; the list
          // payload carries `dischargeInitiatedAt` since Pm-IPD #218.
          !record?.dischargeInitiatedAt &&
          !record?.patientData?.dischargeInitiatedAt &&
          // v0.8 — discharge planning can now START on GenX's side (their pre-discharge-planning
          // bucket). The list payload's `dischargePlanned` is ONE flag for "planning already
          // exists" from EITHER side (TP initiate OR GenX's planned marker) — when set, Initiate
          // Discharge is hidden: the nurse is already driving the flow in GenX.
          !record?.dischargePlanned &&
          !record?.patientData?.dischargePlanned;
        const showEditDischargeDetailsAction =
          isMaheHospital &&
          (isDischargeQueue || isIntimateDischargeList || isDischargePlannedList) &&
          !isDischargedPatients &&
          // Queue membership itself proves the discharge was initiated — the queue list
          // payload doesn't carry the initiation fields the intimate list has.
          (rowDischargeInitiated || isDischargeQueue) &&
          !rowBillingCleared &&
          !rowFinallyDischarged &&
          !rowDischargeStateLocked;
        const popoverKey =
          record?.patientData?.admissionId ??
          record?.admissionId ??
          record?.patientData?.patientId ??
          record?.patientId ??
          record?.patientData?.id ??
          record?.id ??
          index;
        return (
          <div className="ipd-row-actions">
            {!isReceptionistIframe ? (
              <TesseractButton
                variant="ghost"
                theme="primary"
                size="sm"
                rightIcon={<TPIcon name="chevron-down" size={16} style={{ transform: "rotate(-90deg)" }} />}
                className="ipd-table-view"
                title="Open patient"
                aria-label={`Open ${record?.patientName || "patient"}`}
                onClick={() => {
                  onViewDetails(record?.patientData);
                }}
              >
                Open
              </TesseractButton>
            ) : null}
            {(
              <Popover
                open={openMoreActionsPopover === popoverKey}
                onOpenChange={(open) => {
                  if (!open) {
                    setOpenMoreActionsPopover(null);
                  }
                }}
                content={
                  <MoreActionsContent
                    onCtaClick={actionObj?.onCtaClick}
                    record={record?.patientData}
                    title={actionObj?.title}
                    onViewAdmissionDetails={(patientData) => {
                      setOpenMoreActionsPopover(null);
                      setSelectedPatientForAdmissionDetails(patientData);
                      setAdmissionDetailsDrawerOpen(true);
                    }}
                    onViewDischargeSummary={handleViewDischargeSummary}
                    isReceptionistIframe={isReceptionistIframe}
                    onTransferWardBed={handleTransferWardBed}
                    onTransferDoctorDepartment={handleTransferDoctorDepartment}
                    onCreateBill={handleCreateBill}
                    onAddAdvance={handleAddAdvance}
                    isDischargedPatients={isDischargedPatients}
                    isDischarged={record?.isDischarged}
                    isInPatients={isInPatients}
                    billDataByAdmissionId={billDataByAdmissionId}
                    hideBillingActions={isGenxIntegratedHospital}
                    showIntimateDischarge={showIntimateDischargeMenu}
                    onIntimateDischarge={handleMarkIntimationDischarge}
                    showInitiateDischarge={showInitiateDischargeAction}
                    onInitiateDischarge={handleInitiateDischarge}
                    showEditDischargeDetails={showEditDischargeDetailsAction}
                    onEditDischargeDetails={handleEditDischargeDetails}
                    isIntimateDischargeList={isIntimateDischargeList}
                    isDischargePlannedList={isDischargePlannedList}
                    showApproveDischarge={
                      isDischargeQueue &&
                      isAdmittingDoctor &&
                      canApproveDischarge &&
                      !isApproved &&
                      !rowBillingCleared
                    }
                    onApproveDischarge={handleApproveDischargeSummary}
                    showRevokeApproval={false}
                    onRevokeApproval={(patientData) =>
                      openReasonAction("revoke", patientData)
                    }
                    showCancelDischarge={
                      isDischargeQueue &&
                      isAdmittingDoctor &&
                      canCancelDischarge &&
                      !rowBillingCleared
                    }
                    onCancelDischarge={(patientData) =>
                      openReasonAction("cancel", patientData)
                    }
                    showMarkForResearch={
                      izZydusUser &&
                      isInPatients &&
                      !isDischargedPatients &&
                      !record?.isDischarged &&
                      !isIntimateDischargeList
                    }
                    onMarkForResearch={openMarkForResearch}
                  />
                }
                trigger="click"
                overlayClassName={`zindex-1000 pp-0 videoTutorial ${popupStyles.scope}`}
                placement="bottomRight"
                arrow={false}
              >
                <TesseractButton
                  variant="ghost" theme="neutral" size="sm" aria-label="More actions" title="More actions"
                  icon={<TPIcon name="3-dots-more" variant="bold" corner="straight" size={18} style={{ transform: "rotate(90deg)" }} />}
                  onClick={() =>
                    showHideMoreActionPopover(
                      !openMoreActionsPopover ? popoverKey
                        : null
                    )
                  }
                  className="ipd-table-more"
                />
              </Popover>
            )}
          </div>
        );
      },
    },
  ];

  const emptyText = (
    <IpdEmptyState
      icon="profile-2user"
      title={
        error
          ? "Using static data. No patients match your filters."
          : isDischargeQueue
          ? "There are no patients in the discharge queue right now!"
          : isDischargedPatients
          ? "There are no discharged patients right now!"
          : isIntimateDischargeList
          ? "There are no intimate discharge records right now!"
          : isDischargePlannedList
          ? "There are no discharge planned patients right now!"
          : "There are no patients right now!"
      }
    />
  );

  // First load only swaps what the cells draw; the list data and sorters stay untouched.
  const showSkeleton = loading && filterParams.page === 1;
  const tableColumns = showSkeleton
    ? columns.map((column) => ({
        ...column,
        render: () => <TesseractSkeleton className={tableStyles.skeleton} width={column.key === "srno" ? 16 : "80%"} />,
      }))
    : columns;

  return (
    <div>
      <div className={`inpatients-table-container ${tableStyles.table}`} aria-busy={showSkeleton}>
        <Table
          columns={tableColumns}
          dataSource={showSkeleton ? SKELETON_ROWS : data}
          onChange={onChange}
          pagination={false}
          locale={{ emptyText }}
          rowKey="id"
          scroll={{ x: "max-content" }}
        />
      </div>

      {loadingMore && (
        <div className={tableStyles.more} role="status" aria-label="Loading more...">
          <TesseractSkeleton height={20} />
          <TesseractSkeleton height={20} />
        </div>
      )}

      {!loading && !loadingMore && hasMore && (
        <div ref={lastElementRef} style={{ height: "20px" }}></div>
      )}
      <DischargeConfirmationModal
        open={warningModalOpen}
        ref={dischargeConfirmationModalRef}
        closeClick={handleWarningModalClose}
        submitClick={showConfirmPopup}
        dateOfDischarge={warningModalOpen?.dateOfDischarge}
        timeOfDischarge={warningModalOpen?.timeOfDischarge}
        plannedDischargeAt={getDischargeDetailValue(
          warningModalOpen,
          "plannedDischargeAt"
        )}
        dischargeType={getDischargeDetailValue(
          warningModalOpen,
          "dischargeType"
        )}
        dischargeSummaryType={
          warningModalOpen?.dischargeSummaryType ||
          getDischargeDetailValue(warningModalOpen, "dischargeType")
        }
        dischargeReason={getDischargeDetailValue(
          warningModalOpen,
          "dischargeReason"
        )}
        dischargePriority={getDischargeDetailValue(
          warningModalOpen,
          "dischargePriority"
        )}
        dischargeRemarks={getDischargeDetailValue(warningModalOpen, "remarks")}
        postDischargeServices={getDischargeDetailValue(
          warningModalOpen,
          "postDischargeServices"
        )}
        opdFollowupPlan={getDischargeDetailValue(
          warningModalOpen,
          "opdFollowupPlan"
        )}
        readmissionRiskId={getDischargeDetailValue(
          warningModalOpen,
          "readmissionRiskId"
        )}
        apiToCall={apiToCall}
        patientId={
          warningModalOpen?.details?.id || 
          warningModalOpen?.patientId ||
          warningModalOpen?.patient_id ||
          warningModalOpen?.patientDetails?.id
        }
        admissionId={
          warningModalOpen?.admissionId ||
          warningModalOpen?.admission_id ||
          warningModalOpen?.admissionDetails?.id ||
          warningModalOpen?.admission?.id
        }
      />
      <DischargeConfirmationPopup
        apiToCall={apiToCall}
        isModalOpen={confirmPopupOpen}
        onCancel={() => {
          setConfirmPopupOpen(null);
        }}
        onConfirm={
          apiToCall === "markPatientAsDischarged"
            ? dischargePatient
            : apiToCall === "updateDischargeDetails"
            ? updateDischargeDetailsPatient
            : apiToCall === "initiateDischarge"
            ? initiateDischargePatient
            : intimateDischargePatient
        }
        isConfirmLoading={isDischargeSubmitting}
      />
      <AdmissionDetailsDrawer
        open={admissionDetailsDrawerOpen}
        onClose={() => {
          setAdmissionDetailsDrawerOpen(false);
          setSelectedPatientForAdmissionDetails(null);
        }}
        patientData={selectedPatientForAdmissionDetails}
      />
      <TransferWardBedDrawer
        open={transferDrawerOpen}
        onClose={() => {
          setTransferDrawerOpen(false);
          setPatientForTransfer(null);
        }}
        patientData={patientForTransfer}
        onSuccess={applyWardTransferLocally}
      />
      <TransferDoctorDepartmentDrawer
        open={doctorDeptDrawerOpen}
        onClose={() => {
          setDoctorDeptDrawerOpen(false);
          setPatientForDoctorDept(null);
        }}
        patientData={patientForDoctorDept}
        onSuccess={applyDoctorTransferLocally}
      />
      {createBillDrawer && selectedPatientForBilling && (
        <Drawer
          rootClassName={popupStyles.scope}
          closeIcon={false}
          placement="right"
          onClose={handleCreateBillDrawer}
          open={createBillDrawer}
          width="100%"
          push={false}
        >
          <CreateBill
            handleCreateBillDrawer={handleCreateBillDrawer}
            isBackModalOpen={isBackModalOpen}
            showHideBackModal={showHideBackModal}
            patientData={transformAdmissionToPatient(selectedPatientForBilling)}
            admissionId={selectedPatientForBilling?.admissionId || selectedPatientForBilling?.admission_id}
            admissionDate={selectedPatientForBilling?.admittedOn || selectedPatientForBilling?.admissionDate}
            admittingDoctorId={selectedPatientForBilling?.doctor?.id}
            admittingDoctorName={selectedPatientForBilling?.doctor?.name}
            editBillData={
              (() => {
                const admId = selectedPatientForBilling?.admissionId || selectedPatientForBilling?.admission_id;
                const rawBill = admId ? billDataByAdmissionId[admId] : null;
                if (!rawBill) return undefined;
                return { ...rawBill, admission: selectedPatientForBilling, patient: {...rawBill?.patient, patientId: rawBill?.patientId || rawBill?.patient?.patientId}};
              })()
            }
            setEditedBillData={(updatedBill) => {
              const admId = selectedPatientForBilling?.admissionId || selectedPatientForBilling?.admission_id;
              if (admId && updatedBill) {
                dispatch(updateBillDataForAdmission({ admissionId: admId, billData: updatedBill }));
              }
            }}
            onBillCreated={() =>
              handleBillCreated(
                selectedPatientForBilling?.admissionId || selectedPatientForBilling?.admission_id
              )
            }
          />
        </Drawer>
      )}
      {addAdvanceDrawer && selectedPatientForBilling && (
        <Drawer
          rootClassName={popupStyles.scope}
          closeIcon={false}
          placement="right"
          onClose={handleAddAdvanceDrawer}
          open={addAdvanceDrawer}
          width="100%"
          push={false}
        >
          <AddAdvance
            handleAddAdvanceDrawer={handleAddAdvanceDrawer}
            patientData={transformAdmissionToPatient(selectedPatientForBilling)}
            isReceptionistDashboard={false}
          />
        </Drawer>
      )}
      <Modal
        rootClassName={popupStyles.scope}
        closeIcon={modalCloseIcon}
        okButtonProps={{ danger: true }}
        open={!!reasonAction}
        title={
          reasonAction?.type === "revoke"
            ? "Revoke Approval"
            : "Cancel Discharge"
        }
        okText={reasonAction?.type === "revoke" ? "Revoke" : "Cancel Discharge"}
        onOk={submitReasonAction}
        onCancel={() => {
          setReasonAction(null);
          setReasonText("");
        }}
      >
        <Input.TextArea
          rows={4}
          value={reasonText}
          onChange={(event) => setReasonText(event.target.value)}
          placeholder={
            reasonAction?.type === "revoke"
              ? "Reason (optional)"
              : "Reason is required"
          }
        />
      </Modal>
      <Modal
        rootClassName={popupStyles.scope}
        closeIcon={modalCloseIcon}
        open={!!markForResearchModal}
        title="Mark for Research"
        okText="Mark for Research"
        onOk={submitMarkForResearch}
        onCancel={() => {
          setMarkForResearchModal(null);
          setResearchNameInput("");
        }}
      >
        <p>Are you sure you want to Mark for Research?</p>
        <AutoComplete
          value={researchNameInput}
          options={researchNameOptions}
          onChange={(value) => setResearchNameInput(value)}
          filterOption={(inputValue, option) =>
            option.value.toLowerCase().includes(inputValue.toLowerCase())
          }
          style={{ width: "100%" }}
          placeholder="Research Name (required): pick an existing one or type a new one"
        />
      </Modal>
    </div>
  );
};

export default PatientsTable;
