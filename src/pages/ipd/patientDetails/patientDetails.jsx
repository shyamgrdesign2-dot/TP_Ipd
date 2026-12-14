import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { LoadingOutlined, MoreOutlined } from "@ant-design/icons";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { IPD } from "../../../utils/locale";
import {
  GB_IPD_CERTIFICATE,
  GB_IPD_ENABLE_WRITE_NOTES,
} from "../../../utils/constants";
import {
  formatDateToShortMonthYear,
  getGenxAccessTokenData,
  getTokenData,
  isGenxIntegratedIpdHospital,
  isMaheIpd,
  transformAdmissionToPatient,
} from "../../../utils/utils";
import { ipdActionErrorMessage } from "../../../api/services/ipd/ipdApiClient";
import { AnimatePresence } from "framer-motion";
import "./styles.scss";
import usePatientContext from "../doctorAgent/stores/patientContext";
import AssessmentsForm from "../assessmentForm/AssessmentsForm";
import AssessmentWriteView from "../assessmentForm/AssessmentWriteView";
import {
  DISCHARGE_VIEWS,
  DischargeViewSwitch,
  DischargeWrittenView,
} from "../tabRx/components/DischargeSummaryActions";
import { readView, writeView } from "../tabRx/utils/viewMemory";
import ToolbarActions from "../components/ToolbarActions/ToolbarActions";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import {
  getAssessmentsData,
  resetAssessmentForm,
  setAdditionalNotesData,
  setChiefComplaint,
  setCustomModules,
  setFunctionalAssessmentData,
  setGynecHistoryData,
  setHistoryOfPresentIllness,
  setLabResults,
  setPhysicalExaminationBasicData,
  setPhysicalExaminationOthersData,
  setPhysicalExaminationProvisionalDiagnosisData,
  setReferredDocForReview,
  setTopInformant,
  setTreatmentPlanData,
  setVitalsData,
} from "../../../redux/ipd/assessmentsFormSlice";
import {
  setMedicalHistoryData,
  setMedicationData,
  clearMedicationData,
  resetPrescriptionData,
} from "../../../redux/prescriptionSlice";
import { addObstetricDetails } from "../../../redux/obstetricSlice";
import { getConsultantNotes } from "../../../redux/ipd/consultantNotesSlice";
import ConsultantNotesTimeline from "../consultantNotes/ConsultantNotesTimeline";
// import LabResultsV2 from "../labResults/LabResultsV2";
import GenxLabResults from "../labResults/GenxLabResults";
import ProgressNotesView from "../progressNotes/progressNotesView/progressNotesView";
import { filterProgressNoteRowsByRange } from "../tabRx/utils/timeline";
import { getProgressNotes } from "../../../redux/ipd/progressNotesSlice";
import EntryModeButton from "../tabRx/components/EntryModeButton";
import WriteNotesEmptyState from "../tabRx/components/WriteNotesEmptyState";
import {
  ENTRY_MODES,
  TAB_RX_EDITOR_ROUTE,
  TAB_RX_FORMS,
  entryNounFor,
} from "../tabRx/constants";
import {
  getOtNotesData,
  resetOtNotesForm,
  resetOtNotesToInitialState,
} from "../../../redux/ipd/otNotesSlice";
import MedicalRecords from "../medicalRecords/IPDMedicalRecords";
import {
  Button,
  Drawer,
  Spin,
  message,
  Modal,
  Input,
  Tag,
  Select,
  Dropdown,
} from "antd";
import UploadDocument from "../../medicalRecords/UploadDocument";
import { getAllPatientDocs } from "../medicalRecords/utils.js/helper";
import VisitMedicalRecords from "../../medicalRecords/components/visitMedicalRecords/VisitMedicalRecords";
import OtNotesTimeline from "../otNotes/OtNotesTimeline";
import { useAssessmentSectionVisibility } from "../../../hooks/useAssessmentSectionVisibility";
import CrossReferralTimeline from "../crossReferral/CrossReferralTimeline";
import {
  getCrossReferralData,
  resetCrossReferralForm,
} from "../../../redux/ipd/crossReferralSlice";
import { getPrintSettings } from "../../../redux/ipd/printSettingsSlice";
import { sendForDischargeApproval } from "../../../redux/ipd/ipdSlice";
import {
  getDischargeSummaryData,
  approveDischargeSummary,
  cancelDischarge,
  clearHistoryVersionData,
  createDraftRevision,
  sendDraftRevision,
  getDischargeSummaryHistoryVersion,
  getDischargeSummaryVersions,
  revokeDischargeSummary,
  resetActualDischargeSummaryData,
  resetDischargeSummaryData,
  resetDischargeSummaryToInitialState,
  resetDischargeWorkflow,
  setProvisionalDiagnosis,
} from "../../../redux/ipd/dischargeSummarySlice";
import {
  addDischargeDataToStore,
  pickActiveDischargeDocument,
} from "../../../utils/dischargeDataMapper";
import PreviewDischargeSummary from "../dischargeSummary/PreviewDischargeSummary";
import DischargeSummaryReadonly from "../dischargeSummary/DischargeSummaryReadonly";
import DischargeVersionPdfModal from "../dischargeSummary/components/DischargeVersionPdfModal";
import DischargeConfirmationModal from "../dischargeSummary/components/DischargeConfirmationModal";
import DischargeConfirmationPopup from "../dischargeSummary/components/DischargeConfirmationPopup";
import DayWiseDiagnosisComparison from "../dischargeSummary/components/DayWiseDiagnosisComparison";
import FullPageLoader from "../../vaccination/components/Loader";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode";
import PatientDetails from "../../PatientDetails";
import { downloadModule, prepareModuleSettingsData, printModule } from "../utils/printDownload";
import { versionChoicesFor } from "../tabRx/components/VersionChoiceMenu";
import {
  hasWrittenNotes,
  printWrittenNotes,
} from "../tabRx/utils/tabRxExport";
import { isWrittenFormNote } from "../tabRx/services/writtenEntriesApi";
import usePrintPreviewSetup from "../../../hooks/usePrintPreviewSetup";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import AdmissionBilling from "../admissionBilling/AdmissionBilling";
import BillingHeaderActions from "../admissionBilling/BillingHeaderActions";
import { fetchActivityLogs } from "../../../redux/ipd/inPatientsSlice";
import ActivityLogs from "./components/ActivityLogs";
import { fetchAdvanceSetting } from "../../opdBilling/service";
import { setAdvancedSettings } from "../../../redux/billingSlice";
import abhaLogo from "../../../assets/images/icons/abha.svg";
import CertificateDetails from "../../../components/medical_certificate/CertificateDetails";
import useNeoPatientMenuDots from "../../../hooks/useNeoPatientMenuDots";
import usePermission, {
  usePermissionsState,
} from "../../../hooks/usePermission";
import { IPD_PRIVILEGES } from "../../../utils/genxPrivileges";
import ApiDischargeSummary from "../../../api/services/ipd/ApiDischargeSummary";
import { getGenxAccessToken } from "../../../utils/genxToken";
import useIpdUiV2 from "../v2/kit/useIpdUiV2";
import { lazyV2 } from "../v2/kit/IpdUiSwitch";
import WorkspaceContentV2 from "../v2/shell/WorkspaceContentV2";
import lazyInline from "../v2/shell/lazyInline";

// IPD UI v2 surfaces (docs/ipd-v2/SPEC.md). Lazy so legacy mode never loads v2 code.
const AssessmentPreviewV2 = lazyV2(() => import("../v2/assessment/preview/AssessmentPreviewV2"), { layout: "document", label: "Loading admission assessment" });
const ProgressNotesPreviewV2 = lazyV2(() => import("../v2/progress/preview/ProgressNotesPreviewV2"), { layout: "timeline", label: "Loading progress notes" });
const ConsultantNotesPreviewV2 = lazyV2(() => import("../v2/consultant/preview/ConsultantNotesPreviewV2"), { layout: "timeline", label: "Loading consultant notes" });
const OtNotesPreviewV2 = lazyV2(() => import("../v2/ot/preview/OtNotesPreviewV2"), { layout: "timeline", label: "Loading OT notes" });
const CrossReferralPreviewV2 = lazyV2(() => import("../v2/crossref/preview/CrossReferralPreviewV2"), { layout: "timeline", label: "Loading cross referrals" });
const DischargeSummaryPreviewV2 = lazyV2(() => import("../v2/discharge/preview/DischargeSummaryPreviewV2"), { layout: "document", label: "Loading discharge summary" });
const LabResultsV2 = lazyV2(() => import("../v2/aux/LabResultsV2"), { layout: "table", label: "Loading lab results" });
const MedicalRecordsV2 = lazyV2(() => import("../v2/aux/MedicalRecordsV2"), { layout: "gallery", label: "Loading medical records" });
const ActivityLogsV2 = lazyV2(() => import("../v2/aux/ActivityLogsV2"), { layout: "list", label: "Loading activity logs" });
// v2 workspace chrome (owner: shell). The layout suspends into the host's FullPageLoader, like the
// remote layout; the inline parts (header slot, record-locked notice) suspend to nothing.
const PatientWorkspaceLayoutV2 = React.lazy(() => import("../v2/shell/PatientWorkspaceLayoutV2"));
const DischargeHeaderSlotV2 = lazyInline(() => import("../v2/shell/DischargeHeaderSlotV2"));
const RecordLockedNoticeV2 = lazyInline(() => import("../v2/shell/RecordLockedNoticeV2"));
// v2 twins of the Write Notes empty state and header CTA (owner: handwritten; same props as legacy).
const WriteNotesEmptyStateV2 = lazyInline(() => import("../v2/handwritten/WriteNotesEmptyStateV2"));
const EntryModeButtonV2 = lazyInline(() => import("../v2/handwritten/EntryModeButtonV2"));

const PatientDetailsLayout = createRemoteComponent("PatientDetailsLayout");

const IPDPatientDetails = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const {
    isEditable = true,
    patient_data,
    patientDetails,
    activeTab,
    fromTab,
  } = state || {};

  const patientId = patientDetails?.details?.id;
  const { admissionId } = patientDetails || {};
  const [isLegalHold, setIsLegalHold] = useState(false);

  const { hasAnyData: hasAnyAssessmentData } = useAssessmentSectionVisibility();
  const { menuIdSet: neoMenuIdSet, defaultMenuId: neoDefaultMenuId } =
    useNeoPatientMenuDots(patientId);
  const neoDefaultAppliedRef = useRef(false);
  const userSelectedMenuRef = useRef(false);
  const settingsNavRef = useRef(false);
  const [menuLayoutKey, setMenuLayoutKey] = useState(0);

  const { assessmentsData } = useSelector((state) => state.assessment);
  const { consultantNotes } = useSelector((state) => state.consultantNotes);
  const {
    otNotesData,
    filteredOtNotesData,
    currentFilterRange: otNotesFilterRange,
  } = useSelector((state) => state.otNotes);
  const { progressNotes, filteredProgressNotes, currentFilterRange } =
    useSelector((state) => state.progressNotes);
  const { medicalRecords } = useSelector((state) => state.medicalRecords);
  const { crossReferralData } = useSelector((state) => state.crossReferral);
  const {
    dischargeSummaryData,
    actualDischargeSummaryData,
    workflow,
    versions,
    versionsLoading,
    versionsError,
    versionsNotFound,
    versionsMeta,
    historyVersionData,
    historyLoading,
  } = useSelector(
    (state) => state.dischargeSummary
  );
  const { printSettings } = useSelector((state) => state.printSettings);
  const { activityLogs } = useSelector((state) => state.inPatients || {});
  const { frequencyList, timingList, patientCertificateList } = useSelector((state) => state.doctors);
  const [open, setOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMenuItem, setActiveMenuItem] = useState("assessment");

  useEffect(() => {
    if (!isMaheIpd() || !admissionId || activeMenuItem !== "dischargeSummary" || !getGenxAccessToken()) return;
    let cancelled = false;
    ApiDischargeSummary.getMrdLegalHold({ admissionId })
      .then((res) => {
        if (!cancelled) setIsLegalHold(res?.legalHold === true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [admissionId, activeMenuItem]);
  const setActiveFormId = usePatientContext((s) => s.setActiveFormId);
  useEffect(() => { setActiveFormId(activeMenuItem); }, [activeMenuItem, setActiveFormId]);
  const [patientData, setPatientData] = useState(null);
  const [shouldOpenCreateBill, setShouldOpenCreateBill] = useState(false);
  const isOnlyViewMode = useOnlyViewMode();
  const isIpdCertificateEnabled = useFeatureIsOn(GB_IPD_CERTIFICATE);
  const canEditReferredPatientDetails =
    isGenxIntegratedIpdHospital() &&
    !!patientDetails?.isCrossReferralPatient &&
    !isOnlyViewMode;
  const isWriteNotesEnabled = useFeatureIsOn(GB_IPD_ENABLE_WRITE_NOTES);
  const isIpdUiV2 = useIpdUiV2();
  const omitWritten = (rows, formKey) => {
    if (isWriteNotesEnabled) return rows;
    if (Array.isArray(rows)) {
      return rows.filter((row) => !isWrittenFormNote(row, formKey));
    }
    if (rows && typeof rows === "object" && isWrittenFormNote(rows, formKey)) {
      return {};
    }
    return rows;
  };
  const dischargeAdmissionId =
    patientDetails?.admissionId || patientDetails?.admission_id || "";
  const [dischargeView, setDischargeView] = useState(DISCHARGE_VIEWS.SMART);

  useEffect(() => {
    if (!dischargeAdmissionId) return;
    const saved = readView(`discharge:${dischargeAdmissionId}`, [
      DISCHARGE_VIEWS.SMART,
      DISCHARGE_VIEWS.WRITTEN,
    ]);
    setDischargeView(saved || DISCHARGE_VIEWS.SMART);
  }, [dischargeAdmissionId]);

  const onDischargeViewChange = (next) => {
    setDischargeView(next);
    if (dischargeAdmissionId) {
      writeView(`discharge:${dischargeAdmissionId}`, next);
    }
  };

  // Medical records states
  const [uploadDocDrawer, setUploadDocDrawer] = useState(false);
  const [medicalReportDrawer, setMedicalReportDrawer] = useState(false);
  const [filesData, setFilesData] = useState([]);
  const [isEditDocument, setIsEditDocument] = useState(false);
  const [shouldShowDeletePopup, setShowDeletePopup] = useState(false);
  const [shouldShowUploadDocPopup, setShowUploadDocPopup] = useState(false);
  const dischargeSummaryReadonlyRef = useRef(null);
  const [user_id, setUserId] = useState(null);
  const [totalAdvanceBalance, setTotalAdvanceBalance] = useState(null);
  const [shouldOpenAddAdvance, setShouldOpenAddAdvance] = useState(false);
  const [shouldOpenCertificateCreate, setShouldOpenCertificateCreate] = useState(false);
  const [dsReasonAction, setDsReasonAction] = useState(null);
  const [dsReasonText, setDsReasonText] = useState("");
  const [dsApprovalModalData, setDsApprovalModalData] = useState(null);
  const [dsApprovalConfirmData, setDsApprovalConfirmData] = useState(null);
  const [isDsApprovalSubmitting, setIsDsApprovalSubmitting] = useState(false);
  const dsApprovalLockRef = useRef(false);
  const dischargeConfirmationModalRef = useRef(null);
  const canPrintDischargeSummary = usePermission(IPD_PRIVILEGES.DS_PRINT);
  const canEditDischargeSummary = usePermission(IPD_PRIVILEGES.DS_EDIT);
  const canApproveDischarge = usePermission(IPD_PRIVILEGES.DS_APPROVE);
  const canRevokeDischarge = usePermission(IPD_PRIVILEGES.DS_REVOKE);
  const canCancelDischarge = usePermission(IPD_PRIVILEGES.DS_CANCEL);
  // WS-O (#82/#83) — submitting a draft revision is the same act as sending a DS for approval.
  const canSendDischargeSummary = usePermission(IPD_PRIVILEGES.DS_SEND);
  const { rbacEnabled: genxRbacEnabled } = usePermissionsState();
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const dispatch = useDispatch();

  const certificatePatientData = useMemo(() => {
    const transformed = transformAdmissionToPatient({
      ...patientDetails,
      patient_unique_id:
        patientDetails?.patient_unique_id || patientDetails?.details?.id,
    });
    if (patient_data?.patient_unique_id) {
      return { ...transformed, ...patient_data };
    }
    return transformed;
  }, [patient_data, patientDetails]);

  useEffect(() => {
    if (!patientDetails || !admissionId) {
      navigate("/ipd/inPatients", { replace: true });
    }
  }, [patientDetails, admissionId]);

  useEffect(() => {
    const { user_id } = getTokenData();
    setUserId(user_id);
  }, []);

  const handleAddAssessmentClick = useCallback(
    (isEmpty = false) => {
      if (isEmpty) {
        dispatch(resetAssessmentForm());
        dispatch(setMedicationData([]));
        dispatch(setMedicalHistoryData([]));
        dispatch(setLabResults([]));
        dispatch(addObstetricDetails([]));
      }
      navigate("/ipd/patient-details/assessment-form", {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          isEditable: true,
        },
      });
    },
    [dispatch, navigate, patient_data, patientDetails, fromTab]
  );

  const handleEditAssessmentTyped = useCallback(
    () => handleAddAssessmentClick(false),
    [handleAddAssessmentClick]
  );

  const handleAddConsultantNotesClick = () => {
    navigate("/ipd/patient-details/consultant-notes", {
      state: {
        patient_data,
        patientDetails,
        fromTab,
      },
    });
  };

  const handleAddOtNotesClick = () => {
    dispatch(resetOtNotesForm());
    // TODO: INTEL - RESET ALL THE DATA IN THE OT NOTES FORM
    navigate("/ipd/patient-details/ot-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        fromTab,
        isNew: true,
      },
    });
  };

  const handleAddCrossReferralClick = () => {
    dispatch(resetCrossReferralForm());
    navigate("/ipd/patient-details/cross-referral", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        fromTab,
      },
    });
  };

  const handleDischargeSummaryClick = () => {
    // dispatch(resetCrossReferralForm());
    navigate("/ipd/patient-details/discharge-summary", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        activeMenuItem,
        fromTab,
      },
    });
  };

  const handleBillingClick = () => {
    setActiveMenuItem("billing");
    setShouldOpenCreateBill(true);
  };

  usePrintPreviewSetup();

  useEffect(() => {
    if (activeMenuItem !== "dischargeSummary" || !patientId || !admissionId) {
      return;
    }
    dispatch(getDischargeSummaryVersions({ patientId, admissionId }));
  }, [activeMenuItem, patientId, admissionId, dispatch]);

  /**
   * Contract v0.6 §2.1 — past BILLING/CLEARED (or a final discharge) the clinical record is
   * view-only across every module, not just the discharge summary. That gate reads the DS
   * workflow, which until now was only fetched on the discharge-summary tab, so assessments /
   * progress notes / consultant notes / OT notes / cross referral had no way to know. Fetch it
   * once per patient on mount — GenX hospitals only, since nowhere else consumes the flags.
   */
  useEffect(() => {
    if (!isGenxIntegratedIpdHospital()) return;
    dispatch(resetDischargeWorkflow());
    if (!patientId || !admissionId) return;
    dispatch(getDischargeSummaryData({ patientId, admissionId }));
  }, [patientId, admissionId, dispatch]);

  useEffect(() => {
    if (patientId && admissionId) {
      getAllPatientDocs(patientId, admissionId, "medical_records");
    }
  }, [patientId, admissionId]);

  const fetchMedicalRecords = () => {
    if (!patientId || !admissionId) {
      return;
    }

    getAllPatientDocs(patientId, admissionId, "medical_records");
  };

  // Drawer Medical Report
  const handleDrawerMedicalReport = () => {
    setMedicalReportDrawer(!medicalReportDrawer);
  };

  // Drawer Upload Document
  const handleDrawerUploadDoc = () => {
    setUploadDocDrawer(!uploadDocDrawer);
  };

  const handleDeletePopup = () => {
    setShowDeletePopup(true);
  };

  const handleUploadDocPopup = () => {
    setShowUploadDocPopup((prev) => !prev);
  };

  const handleMedicalRecordsClick = () => {
    handleDrawerUploadDoc();
    // navigate("/ipd/patient-details/medical-records", {
    //   state: {
    //     patient_data,
    //     patientDetails,
    //     isEditable: true,
    //   },
    // });
  };

  const handleCertificateCreateClick = () => {
    setShouldOpenCertificateCreate(true);
  };

  const handleProgressNotesClick = () => {
    navigate("/ipd/patient-details/progress-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        fromTab,
      },
    });
  };

  const openTabRxEditor = (formKey) => {
    navigate(TAB_RX_EDITOR_ROUTE, {
      state: {
        patient_data,
        patientDetails,
        fromTab,
        formKey,
      },
    });
  };

  const startEntry = (formKey, mode = ENTRY_MODES.TAB_RX) => {
    if (mode === ENTRY_MODES.TYPE_RX) {
      if (formKey === "progress") {
        handleProgressNotesClick();
      } else if (formKey === "consultantNotes") {
        handleAddConsultantNotesClick();
      } else if (formKey === "otNotes") {
        handleAddOtNotesClick();
      } else if (formKey === "assessment") {
        handleAddAssessmentClick(true);
      } else if (formKey === "crossReferral") {
        handleAddCrossReferralClick();
      }
      return;
    }
    openTabRxEditor(formKey);
  };

  useEffect(() => {
    const data = {
      fullName: patientDetails?.details?.name,
      gender: patientDetails?.details?.gender,
      age: patientDetails?.details?.age,
      wardBedNumber: `${patientDetails?.ward?.title} - ${patientDetails?.room?.title}`,
      consultant: patientDetails?.doctor?.name,
      admittedOn: formatDateToShortMonthYear(patientDetails?.admittedOn),
    };
    setPatientData(data);
  }, [patientDetails]);
  // Set active menu item based on activeTab, else first Neo module with data
  useEffect(() => {
    if (activeTab) {
      setActiveMenuItem(activeTab);
      return;
    }
    if (
      neoDefaultMenuId &&
      !neoDefaultAppliedRef.current &&
      !userSelectedMenuRef.current
    ) {
      neoDefaultAppliedRef.current = true;
      setActiveMenuItem((prev) => {
        if (prev === neoDefaultMenuId) return prev;
        return neoDefaultMenuId;
      });
      // Remount shared-ui so sidebar highlights the Neo default section
      setMenuLayoutKey((key) => key + 1);
    }
  }, [activeTab, neoDefaultMenuId]);

  const addDataToStore = (data) => {
    if (data) {
      // Chief Complaint
      dispatch(setChiefComplaint(data?.basicInfo?.presentingComplaints || []));
      dispatch(setTopInformant(data?.basicInfo?.topInformant || null));

      // History of Present Illness
      dispatch(
        setHistoryOfPresentIllness(
          data?.basicInfo?.historyOfPresentIllness || []
        )
      );

      // Medication
      dispatch(setMedicationData(data?.basicInfo?.medications || []));

      // Lab Results
      dispatch(setLabResults(data?.basicInfo?.labResults || []));

      // Medical History
      dispatch(
        setMedicalHistoryData(data?.basicInfo?.pastMedicalHistory || [])
      );

      // Gynec / obstetric history are objects. An empty array fails the
      // discharge-summary PUT ("obstetricHistory must be object").
      const asHistoryObject = (value) =>
        value && typeof value === "object" && !Array.isArray(value) ? value : {};
      dispatch(setGynecHistoryData(asHistoryObject(data?.basicInfo?.gyneacHistory)));
      dispatch(addObstetricDetails(asHistoryObject(data?.basicInfo?.obstetricHistory)));

      // Physical Examination Vitals Data
      dispatch(setVitalsData(data?.physicalExamination?.vitals || {}));

      dispatch(setProvisionalDiagnosis(data?.provisionalDiagnosis || []));

      // Physical Examination Others Data
      dispatch(
        setPhysicalExaminationOthersData(
          data?.physicalExamination?.others || []
        )
      );

      // Physical Examination Basic Data
      dispatch(
        setPhysicalExaminationBasicData(
          data?.physicalExamination?.examination || {}
        )
      );

      // Functional Assessment Data
      const functionalAssessmentWithoutReferredDoc = {
        ...data?.functionalAssessment,
      };
      delete functionalAssessmentWithoutReferredDoc.referredToPhysiotherapyForReview;
      dispatch(
        setFunctionalAssessmentData(
          functionalAssessmentWithoutReferredDoc || {}
        )
      );

      // Treatment Plan Data
      dispatch(setTreatmentPlanData(data?.treatmentPlan || {}));

      // Additional Notes Data
      dispatch(setAdditionalNotesData(data?.additionalNotes || {}));

      // Referred Doc For Review
      dispatch(
        setReferredDocForReview(
          data?.functionalAssessment?.referredToPhysiotherapyForReview || null
        )
      );

      // Custom Modules
      dispatch(setCustomModules(data?.customModules || []));
    }
  };

  const getAdvanceSettings = async () => {
    const advanceSettingsResponse = await fetchAdvanceSetting();
    if (advanceSettingsResponse) {
      dispatch(setAdvancedSettings(advanceSettingsResponse));
    }
  };

  useEffect(() => {
    // Handle billing separately as it doesn't require patientId/admissionId for advance settings
    if (activeMenuItem === "billing") {
      getAdvanceSettings();
      setIsLoading(false);
      return;
    }

    if (!patientId || !admissionId) {
      setIsLoading(false);
      return;
    }

    if (activeMenuItem === "assessment") {
      dispatch(getAssessmentsData({ patientId, admissionId }))
        .then((res) => {
          if (!res?.payload?.assessment) return;
          addDataToStore(res.payload.assessment);
        })
        .then(() => {
          setIsLoading(false);
        });
    } else if (activeMenuItem === "consultantNotes") {
      dispatch(getConsultantNotes({ patientId, admissionId }))
        .catch((error) => {
          console.error("Error fetching consultant notes:", error);
        })
        .then(() => {
          setIsLoading(false);
        });
    } else if (activeMenuItem === "progress") {
      dispatch(getProgressNotes({ patientId, admissionId }))
        .catch((error) => {
          console.error("Error fetching progress notes:", error);
        })
        .then(() => {
          setIsLoading(false);
        });
    } else if (activeMenuItem === "otNotes") {
      dispatch(getOtNotesData({ patientId, admissionId }))
        .catch((error) => {
          console.error("Error fetching OT notes:", error);
        })
        .then(() => {
          setIsLoading(false);
        });
    } else if (activeMenuItem === "crossReferral") {
      dispatch(getCrossReferralData({ patientId, admissionId }))
        .catch((error) => {
          console.error("Error fetching Cross Referral notes:", error);
        })
        .then(() => {
          setIsLoading(false);
        });
    } else if (activeMenuItem === "records") {
      // if (patient_data.patient_unique_id) {
      //   getAllPatientDocs( patient_data.patient_unique_id , admissionId, "medical_records");
      // }
      // dispatch(getProgressNotes({ patientId, admissionId })).catch(
      //   (error) => {
      //     console.error("Error fetching progress notes:", error);
      //   }
      // );
      setIsLoading(false);
    } else if (activeMenuItem === "dischargeSummary") {
      dispatch(getDischargeSummaryData({ patientId, admissionId }))
        .then((res) => {
          // Hydrate the form state with the ACTIVE edition (the in-progress revision draft when
          // one exists) so the edit screen — which reuses this form state — shows the latest
          // version's data, matching the read-only preview.
          addDischargeDataToStore(
            pickActiveDischargeDocument(res.payload),
            dispatch
          );
          setIsLoading(false);
        })
        .catch((error) => {
          console.error("Error fetching discharge summary:", error);
        });
    } else if (activeMenuItem === "opd") {
      setIsLoading(false);
    } else if (activeMenuItem === "certificate") {
      setIsLoading(false);
    } else if (activeMenuItem === "activityLogs") {
      dispatch(fetchActivityLogs({ admissionId }))
        .unwrap()
        .catch(() => {
          message.error("Failed to fetch activity logs");
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
  }, [activeMenuItem, admissionId, patientId, dispatch]);

  const handleEmptyCtaClick = {
    assessment: () => handleAddAssessmentClick(true),
    otNotes: handleAddOtNotesClick,
    consultantNotes: handleAddConsultantNotesClick,
    progress: handleProgressNotesClick,
    records: handleMedicalRecordsClick,
    crossReferral: handleAddCrossReferralClick,
    dischargeSummary: handleDischargeSummaryClick,
    billing: handleBillingClick,
    certificate: handleCertificateCreateClick,
  };

  const isDataPresent = useMemo(() => {
    if (
      activeMenuItem === "assessment" &&
      (!!assessmentsData || hasAnyAssessmentData)
    ) {
      return Object.keys(assessmentsData || {})?.length > 0;
    } else if (
      activeMenuItem === "otNotes" &&
      Array.isArray(otNotesData) &&
      otNotesData.length > 0
    ) {
      return true;
    } else if (activeMenuItem === "crossReferral") {
      return !!crossReferralData?.length;
    } else if (activeMenuItem === "dischargeSummary") {
      // return !!dischargeSummaryData && !!dischargeSummaryData.patientInformation && Object.keys(dischargeSummaryData.patientInformation).length > 0;
      return true;
    } else if (activeMenuItem === "consultantNotes") {
      return !!consultantNotes?.length;
    } else if (activeMenuItem === "progress") {
      return !!progressNotes?.length;
    } else if (activeMenuItem === "records") {
      return !!medicalRecords?.length;
    } else if (activeMenuItem === "labResults") {
      return true;
    } else if (activeMenuItem === "opd") {
      return true;
    } else if (activeMenuItem === "certificate") {
      return true;
    } else if (activeMenuItem === "activityLogs") {
      return !isLoading || !!activityLogs?.data?.length;
    } else if (activeMenuItem === "billing") {
      return true;
    }
    return false;
  }, [
    assessmentsData,
    otNotesData,
    activeMenuItem,
    consultantNotes,
    progressNotes,
    hasAnyAssessmentData,
    crossReferralData,
    medicalRecords,
    dischargeSummaryData,
    activityLogs,
    isLoading,
  ]);

  const onRequestClose = () => {
    dispatch(resetOtNotesForm());
    dispatch(resetCrossReferralForm());
    dispatch(resetActualDischargeSummaryData());
    dispatch(resetDischargeSummaryToInitialState());
    dispatch(resetDischargeSummaryData());
    if (fromTab === "inPatients") {
      navigate("/ipd/inPatients");
    } else if (fromTab === "dischargedPatients") {
      navigate("/ipd/dischargedPatients");
    } else if (fromTab === "dischargeQueue") {
      navigate("/ipd/approveToDischagePatients");
    } else if (fromTab === "dischargePlanned") {
      navigate("/ipd/discharge-planned");
    } else if (fromTab === "crossReferralPatients") {
      navigate("/ipd/inPatients");
    } else {
      navigate(`/ipd/inPatients`, {});
    }
  };
  const handleCustomizeClick = async () => {
    const openSettings = (path, moduleType, data) => {
      navigate(path, {
        state: { patientDetails, moduleType, data },
      });
    };
    if (activeMenuItem === "dischargeSummary") {
      openSettings(
        "/ipd/discharge-summary/configure-print-settings",
        "dischargeSummary",
        actualDischargeSummaryData
      );
      return;
    }
    const target = {
      consultantNotes: {
        path: "/ipd/consultant-notes/configure-print-settings",
        moduleType: "consultationNotes",
        documentType: "consultationNotes",
        rawData: omitWritten(consultantNotes, "consultantNotes"),
      },
      progress: {
        path: "/ipd/progress-notes/configure-print-settings",
        moduleType: "progressNotes",
        documentType: "progressNotes",
        rawData: getProgressNotesDataForOutput(),
      },
      crossReferral: {
        path: "/ipd/cross-referral/configure-print-settings",
        moduleType: "crossReferral",
        documentType: "crossReferral",
        rawData: omitWritten(crossReferralData, "crossReferral"),
      },
      otNotes: {
        path: "/ipd/ot-notes/configure-print-settings",
        moduleType: "otNotes",
        documentType: "otNotes",
        rawData: getOtNotesDataForOutput(),
      },
      assessment: {
        path: "/ipd/admission-assessment/configure-print-settings",
        moduleType: "assessments",
        documentType: "assessments",
        rawData: omitWritten(assessmentsData, "assessment"),
      },
    }[activeMenuItem];
    if (!target || settingsNavRef.current) return;
    settingsNavRef.current = true;
    const closeLoading = message.loading("Opening print settings...", 0);
    let loadingClosed = false;
    const hideLoading = () => {
      if (loadingClosed) return;
      loadingClosed = true;
      closeLoading();
    };
    try {
      const data = await prepareModuleSettingsData(
        target.documentType,
        patientDetails,
        target.rawData
      );
      openSettings(target.path, target.moduleType, data);
    } catch (error) {
      hideLoading();
      console.error("Error opening print settings:", error);
      message.error(error?.message || "Could not open print settings.");
    } finally {
      hideLoading();
      settingsNavRef.current = false;
    }
  };
  // console.log("INTEL ==> patientDetails", patientDetails);
  // console.log('INTEL ==> TRANSFORMED PATIENT DETAILS', transformAdmissionToPatient(patientDetails))
  const onHandleSelect = (id) => {
    if (id === "records") {
      fetchMedicalRecords();
    }

    if (activeMenuItem === id) {
      return;
    }
    userSelectedMenuRef.current = true;
    setActiveMenuItem(id);
    setIsLoading(true);
    if (id === "dischargeSummary" || id === "opd") {
      dispatch(resetAssessmentForm());
      dispatch(resetDischargeSummaryToInitialState());
      dispatch(resetPrescriptionData());
      dispatch(resetOtNotesToInitialState());
    } else if (id === "consultantNotes") {
      dispatch(resetAssessmentForm());
    } else if (id === "assessment") {
      dispatch(resetAssessmentForm());
      dispatch(resetDischargeSummaryToInitialState());
    }
    navigate("/ipd/patient-details", {
      state: {
        patientDetails,
        fromTab,
        patient_data:
          id === "opd" || id === "certificate"
            ? transformAdmissionToPatient({
                ...patientDetails,
                patient_unique_id:
                  patientDetails?.patient_unique_id ||
                  patient_data?.patient_unique_id ||
                  patientDetails?.details?.id,
              })
            : patient_data,
        // patient_data: {
        //   pm_salutation: "",
        //   pm_fullname: "Neel",
        //   pm_id: 74954,
        //   pm_pid: "PAT0729",
        //   pm_contact_no: "1760506186",
        //   patient_unique_id: 424553645634,
        //   pm_gender: "Male",
        //   ageDays: 28,
        //   ageMonths: 0,
        //   ageYears: 26,
        //   pm_dob: "1999-10-02",
        //   tpml_refrence_id: "EXT1001012399",
        //   pm_address: "",
        //   pm_area: "",
        //   pm_city: "",
        //   pm_state: "",
        //   pm_pincode: "",
        //   pm_blood_group: "A+",
        //   category: null,
        //   lastVisitDate: "2025-10-17",
        //   pm_first_name: "Neel",
        // },
        isEditable: false,
        activeTab: id,
      },
      replace: true,
    });
  };

  const handleDischargeSummaryPrintPreview = () => {
    navigate("/ipd/discharge-summary/preview", {
      state: {
        patientDetails,
      },
    });
  };

  const printModeFromChoice = (choice) =>
    choice === "written" || choice === "digital" ? choice : "auto";

  const handleWrittenOrNavigatePreview = async ({
    choice,
    formKey,
    rows,
    navigateToPreview,
  }) => {
    const mode = printModeFromChoice(choice);
    if (mode === "written") {
      try {
        await printWrittenNotes(rows, formKey, patientDetails);
      } catch (error) {
        message.error(
          error?.message || "Could not preview handwritten pages."
        );
      }
      return;
    }
    navigateToPreview(mode);
  };

  const handleCrossReferralPrintPreview = (choice) => {
    handleWrittenOrNavigatePreview({
      choice,
      formKey: "crossReferral",
      rows: omitWritten(crossReferralData, "crossReferral"),
      navigateToPreview: (printMode) =>
        navigate("/ipd/cross-referral/preview", {
          state: { patientDetails, printMode },
        }),
    });
  };

  const handleAssessmentPrintPreview = (choice) => {
    handleWrittenOrNavigatePreview({
      choice,
      formKey: "assessment",
      rows: omitWritten(assessmentsData, "assessment"),
      navigateToPreview: (printMode) =>
        navigate("/ipd/admission-assessment/preview", {
          state: { patientDetails, printMode },
        }),
    });
  };

  const handleOTNotesPrintPreview = (choice) => {
    const previewData = getOtNotesDataForOutput();
    if (
      hasActiveOtNotesFilter &&
      (!Array.isArray(previewData) || previewData.length === 0)
    ) {
      message.warning(
        "No OT notes found for the selected date range to preview."
      );
      return;
    }
    handleWrittenOrNavigatePreview({
      choice,
      formKey: "otNotes",
      rows: previewData,
      navigateToPreview: (printMode) =>
        navigate("/ipd/ot-notes/preview", {
          state: {
            patientDetails,
            fromTab,
            otNotesData: previewData,
            filterRange: otNotesFilterRange,
            printMode,
          },
        }),
    });
  };

  const handleConsultantNotesPrintPreview = (choice) => {
    handleWrittenOrNavigatePreview({
      choice,
      formKey: "consultantNotes",
      rows: omitWritten(consultantNotes, "consultantNotes"),
      navigateToPreview: (printMode) =>
        navigate("/ipd/consultant-notes/preview", {
          state: { patientDetails, printMode },
        }),
    });
  };

  const getProgressNotesDataForOutput = () => {
    const baseData = Array.isArray(progressNotes) ? progressNotes : [];
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;
    const source = hasActiveFilter
      ? filterProgressNoteRowsByRange(baseData, currentFilterRange)
      : baseData;
    return omitWritten(source, "progress");
  };

  const hasActiveOtNotesFilter =
    otNotesFilterRange?.startDate && otNotesFilterRange?.endDate;

  const getOtNotesDataForOutput = () => {
    return omitWritten(
      hasActiveOtNotesFilter
        ? Array.isArray(filteredOtNotesData)
          ? filteredOtNotesData
          : []
        : otNotesData,
      "otNotes"
    );
  };

  const handleProgressNotesPrintPreview = (choice) => {
    const previewData = getProgressNotesDataForOutput();
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;

    if (hasActiveFilter && previewData.length === 0) {
      message.warning(
        "No progress notes found for the selected date range to preview."
      );
      return;
    }

    handleWrittenOrNavigatePreview({
      choice,
      formKey: "progress",
      rows: previewData,
      navigateToPreview: (printMode) =>
        navigate("/ipd/progress-notes/preview", {
          state: {
            patientDetails,
            fromTab,
            progressNotesData: previewData,
            filterRange: currentFilterRange,
            printMode,
          },
        }),
    });
  };

  const handleProgressNotesPrint = async (choice) => {
    const notesToPrint = getProgressNotesDataForOutput();
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;

    if (hasActiveFilter && notesToPrint.length === 0) {
      message.warning(
        "No progress notes found for the selected date range to print."
      );
      return;
    }

    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };

    try {
      await printModule(
        "progressNotes",
        printSettings,
        patientDetails,
        notesToPrint,
        [],
        [],
        options
      );
    } catch (error) {
      console.error("Error printing progress notes:", error);
      message.error(error?.message || "Could not print progress notes.");
    }
  };

  const handleProgressNotesDownload = async (choice) => {
    const notesToDownload = getProgressNotesDataForOutput();
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;

    if (hasActiveFilter && notesToDownload.length === 0) {
      message.warning(
        "No progress notes found for the selected date range to download."
      );
      return;
    }

    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };

    try {
      await downloadModule(
        "progressNotes",
        printSettings,
        patientDetails,
        notesToDownload,
        [],
        [],
        options
      );
    } catch (error) {
      console.error("Error downloading progress notes:", error);
      message.error(error?.message || "Could not download progress notes.");
    }
  };

  // Assessment: print & download
  const handleAssessmentPrint = async (choice) => {
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      await printModule(
        "assessments",
        printSettings,
        patientDetails,
        omitWritten(assessmentsData, "assessment"),
        frequencyList,
        timingList,
        options
      );
    } catch (error) {
      console.error("Error printing assessment:", error);
      message.error(error?.message || "Could not print assessment.");
    }
  };

  const handleAssessmentDownload = async (choice) => {
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      await downloadModule(
        "assessments",
        printSettings,
        patientDetails,
        omitWritten(assessmentsData, "assessment"),
        frequencyList,
        timingList,
        options
      );
    } catch (error) {
      console.error("Error downloading assessment:", error);
      message.error(error?.message || "Could not download assessment.");
    }
  };

  // Consultant Notes: print & download
  const handleConsultantNotesPrint = async (choice) => {
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      let notes = consultantNotes;
      if (!Array.isArray(notes) || notes.length === 0) {
        try {
          const res = await dispatch(
            getConsultantNotes({ patientId, admissionId })
          );
          notes = res?.payload || notes;
        } catch (e) {
          console.error("Error fetching consultant notes before print:", e);
        }
      }
      notes = omitWritten(notes, "consultantNotes");
      await printModule(
        "consultationNotes",
        printSettings,
        patientDetails,
        notes,
        frequencyList,
        timingList,
        options
      );
    } catch (error) {
      console.error("Error printing consultant notes:", error);
      message.error(error?.message || "Could not print consultant notes.");
    }
  };

  const handleConsultantNotesDownload = async (choice) => {
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      let notes = consultantNotes;
      if (!Array.isArray(notes) || notes.length === 0) {
        try {
          const res = await dispatch(
            getConsultantNotes({ patientId, admissionId })
          );
          notes = res?.payload || notes;
        } catch (e) {
          console.error("Error fetching consultant notes before download:", e);
        }
      }
      notes = omitWritten(notes, "consultantNotes");
      await downloadModule(
        "consultationNotes",
        printSettings,
        patientDetails,
        notes,
        frequencyList,
        timingList,
        options
      );
    } catch (error) {
      console.error("Error downloading consultant notes:", error);
      message.error(error?.message || "Could not download consultant notes.");
    }
  };

  // OT Notes: print & download
  const handleOTNotesPrint = async (choice) => {
    const otNotesToPrint = getOtNotesDataForOutput();
    if (
      hasActiveOtNotesFilter &&
      (!Array.isArray(otNotesToPrint) || otNotesToPrint.length === 0)
    ) {
      message.warning(
        "No OT notes found for the selected date range to print."
      );
      return;
    }
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      await printModule(
        "otNotes",
        printSettings,
        patientDetails,
        otNotesToPrint,
        [],
        [],
        options
      );
    } catch (error) {
      console.error("Error printing OT notes:", error);
      message.error(error?.message || "Could not print OT notes.");
    }
  };

  const handleOTNotesDownload = async (choice) => {
    const otNotesToDownload = getOtNotesDataForOutput();
    if (
      hasActiveOtNotesFilter &&
      (!Array.isArray(otNotesToDownload) || otNotesToDownload.length === 0)
    ) {
      message.warning(
        "No OT notes found for the selected date range to download."
      );
      return;
    }
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      await downloadModule(
        "otNotes",
        printSettings,
        patientDetails,
        otNotesToDownload,
        [],
        [],
        options
      );
    } catch (error) {
      console.error("Error downloading OT notes:", error);
      message.error(error?.message || "Could not download OT notes.");
    }
  };

  // Cross Referral: print & download
  const handleCrossReferralPrint = async (choice) => {
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      await printModule(
        "crossReferral",
        printSettings,
        patientDetails,
        omitWritten(crossReferralData, "crossReferral"),
        [],
        [],
        options
      );
    } catch (error) {
      console.error("Error printing cross referral:", error);
      message.error(error?.message || "Could not print cross referral.");
    }
  };

  const handleCrossReferralDownload = async (choice) => {
    const mode = printModeFromChoice(choice);
    const options = mode === "auto" ? {} : { mode };
    try {
      await downloadModule(
        "crossReferral",
        printSettings,
        patientDetails,
        omitWritten(crossReferralData, "crossReferral"),
        [],
        [],
        options
      );
    } catch (error) {
      console.error("Error downloading cross referral:", error);
      message.error(error?.message || "Could not download cross referral.");
    }
  };

  const getDsStatusValue = (status) =>
    String(status || "Draft")
      .replace(/\s+/g, "")
      .toLowerCase();

  const getDsStatusLabel = (status, isDischarged = false) => {
    if (isDischarged) return "Discharged";

    switch (getDsStatusValue(status)) {
      case "pending":
      case "approvalpending":
      case "sentforapproval":
        return "Approval Pending";
      case "approved":
        return "Approved";
      case "draft":
      case "revoked":
      case "revokedfromapproval":
        return "Draft";
      default:
        return status || "Draft";
    }
  };

  const getDsStatusColor = (status, isDischarged = false) => {
    if (isDischarged) return "green";

    switch (getDsStatusValue(status)) {
      case "pending":
      case "approvalpending":
      case "sentforapproval":
        return "blue";
      case "approved":
        return "green";
      default:
        return "default";
    }
  };

  const dsPatientId = patientDetails?.details?.id;
  const dsWorkflow = {
    ...workflow,
    ...actualDischargeSummaryData?.workflow,
    status:
      actualDischargeSummaryData?.status ||
      actualDischargeSummaryData?.workflow?.status ||
      workflow?.status,
    printEnabled:
      actualDischargeSummaryData?.printEnabled ??
      actualDischargeSummaryData?.workflow?.printEnabled ??
      workflow?.printEnabled,
    finallyDischarged:
      actualDischargeSummaryData?.finallyDischarged ??
      actualDischargeSummaryData?.isDischarged ??
      actualDischargeSummaryData?.workflow?.finallyDischarged ??
      workflow?.finallyDischarged,
    billingCleared:
      actualDischargeSummaryData?.billingCleared ??
      actualDischargeSummaryData?.workflow?.billingCleared ??
      workflow?.billingCleared,
  };
  // Handoff print gate: `DS_PRINT && (!genxRbac || printEnabled)` — the printEnabled hard gate
  // (#30: DS must be Approved) applies only where the GenX workflow runs; every other hospital
  // keeps its unconditional print exactly as today.
  const dsCanPrint =
    canPrintDischargeSummary && (!genxRbacEnabled || !!dsWorkflow.printEnabled);
  const dsGenxSelfIds = useMemo(() => {
    if (!isGenxIntegratedIpdHospital()) return [];
    const claims = getGenxAccessTokenData();
    return [claims?.userId, claims?.empId]
      .filter((value) => value !== undefined && value !== null && `${value}` !== "")
      .map(String);
  }, []);
  const dsAdmittingDoctorId =
    patientDetails?.doctorId ||
    patientDetails?.doctor?.id ||
    patientDetails?.admittingDoctor?.id ||
    actualDischargeSummaryData?.patientInformation?.primaryConsultant?.id;
  const isDsAdmittingDoctor = isGenxIntegratedIpdHospital()
    ? dsGenxSelfIds.includes(String(dsAdmittingDoctorId || ""))
    : String(dsAdmittingDoctorId || "") === String(user_id || "");

  const currentDsVersion =
    versions?.find((item) => item.current) ||
    versions?.find(
      (item) =>
        String(item?.version) === String(versionsMeta?.documentVersion)
    );
  const hasVersionLifecycle = versions?.length > 0 && !versionsNotFound;
  // WS-O (#82/#83) — when a not-yet-approved revision (Draft/Pending) exists, the LATEST edition
  // is that in-progress draft. Surface it as the active on-screen document, and drive the status
  // chip / edit gating off the draft's own status instead of the approved live document.
  const dsRevisionDraft = hasVersionLifecycle
    ? versionsMeta?.draft || null
    : versionsMeta?.draft || actualDischargeSummaryData?.revisionDraft || null;
  const dsRevisionDraftStatus =
    versionsMeta?.draft?.status ||
    versionsMeta?.draft?.editionStatus ||
    dsRevisionDraft?.status ||
    dsRevisionDraft?.editionStatus ||
    null;
  const dsRevisionDraftStatusValue = getDsStatusValue(dsRevisionDraftStatus);
  const dsRevisionDraftDocument =
    dsRevisionDraft?.dischargedSummary ||
    dsRevisionDraft?.document ||
    dsRevisionDraft?.dischargeSummary ||
    null;
  const hasRevisionDraftStatus = ["draft", "pending"].includes(
    dsRevisionDraftStatusValue
  );
  const hasRevisionDraftDocument =
    !!dsRevisionDraftDocument && Object.keys(dsRevisionDraftDocument).length > 0;
  const hasActiveRevisionDraft =
    hasRevisionDraftStatus &&
    (hasRevisionDraftDocument || !!versionsMeta?.draft);
  // Memoized so the reference is stable across renders — it feeds the read-only PDF preview,
  // which otherwise regenerates the PDF on every render (a fresh object each time churns the
  // react-pdf/pdfjs blob and throws "requestLoadedStream" null).
  const dsActiveDocument = useMemo(
    () =>
      hasRevisionDraftDocument
        ? pickActiveDischargeDocument(actualDischargeSummaryData)
        : actualDischargeSummaryData,
    [hasRevisionDraftDocument, actualDischargeSummaryData]
  );
  // A sent revision (Pending) is read-only until approved/revoked; a Draft is still editable.
  // Action gates must use the edition approval lifecycle. On current Pm-IPD, `/versions` can return
  // `editionStatus: APPROVED` while `status: Draft` is still used for the watermark/discharge state.
  const dsStatusValue = getDsStatusValue(
    hasActiveRevisionDraft
      ? dsRevisionDraftStatus
      : hasVersionLifecycle
      ? versionsMeta?.editionStatus || currentDsVersion?.status
      : dsWorkflow.status
  );
  const latestEditionStatusValue = getDsStatusValue(
    versionsMeta?.editionStatus ||
      versionsMeta?.status ||
      currentDsVersion?.status ||
      dsWorkflow.status
  );
  const hasApprovedLatestEdition =
    hasVersionLifecycle && latestEditionStatusValue === "approved";
  const isDsApproved = dsStatusValue === "approved";
  const isDsActiveEditionEditable = hasActiveRevisionDraft
    ? dsRevisionDraftStatusValue === "draft"
    : !isDsApproved;
  const isDsDischarged = !!(
    dsWorkflow.finallyDischarged ||
    patientDetails?.isDischarged ||
    patientDetails?.dischargeInfo?.isDischarged ||
    String(patientDetails?.dischargeState || "").toUpperCase() === "DISCHARGED"
  );
  /**
   * MAHE v2 (contract v0.5 §4a) — post-discharge the DS FREEZES: every mutating action (edit,
   * send-for-approval, approve, revoke, cancel, new version) disappears and the summary is view
   * & print only. Gated to MAHE so every other hospital keeps today's post-discharge behavior
   * pixel-identical; Pm-IPD enforces the same rule server-side with 409 DS_FROZEN_DISCHARGED.
   */
  const isDsFrozen = isMaheIpd() && isDsDischarged;
  /**
   * Contract v0.6 §2.1 — the DS lock point moves EARLIER, to BILLING-CLEAR: once GenX reports
   * BILLING/CLEARED, its CPOE is closed and the summary can no longer change — approve, revoke,
   * edit, send-for-approval and create-new-version are all withheld (print only, and the DRAFT
   * watermark is already off via `finalPrintReady`). The discharge freeze above then takes over
   * once GenX performs the discharge. Pm-IPD backstops with 409 DS_LOCKED_BILLING_CLEARED.
   */
  const isDsBillingLocked = isMaheIpd() && !!dsWorkflow.billingCleared;
  const isDsLocked = isDsFrozen || isDsBillingLocked;
  const hasPendingWorkflowStatus = [
    "pending",
    "approvalpending",
    "sentforapproval",
  ].includes(dsStatusValue);
  const hasPendingPatientStatus = !isMaheIpd()
    ? !!patientDetails?.sentForApproval ||
      String(
        patientDetails?.dischargeApprovalInfo?.approvalStatus || ""
      ).toLowerCase() === "pending"
    : false;
  const isPatientInDischargeQueue = isMaheIpd()
    ? !!(
        patientDetails?.isIntimateDischarged ||
        patientDetails?.dischargeInfo?.isIntimateDischarged ||
        patientDetails?.patientData?.isIntimateDischarged
      )
    : !!(
        patientDetails?.sentForApproval ||
        patientDetails?.dischargeInfo?.sentForApproval ||
        patientDetails?.patientData?.sentForApproval
      );
  const isDsApprovalPending =
    !isDsApproved &&
    !isDsDischarged &&
    (hasPendingWorkflowStatus || hasPendingPatientStatus);
  const dsDisplayStatus = hasActiveRevisionDraft
    ? dsRevisionDraftStatus
    : isDsApprovalPending
    ? "Pending"
    : hasVersionLifecycle
    ? versionsMeta?.status || versionsMeta?.editionStatus || dsWorkflow.status
    : dsWorkflow.status;
  const isDischargeSummaryNotFound =
    versionsError?.reason === "discharge_summary_not_found" ||
    (versionsError?.status === 404 &&
      versionsError?.message === "No discharge summary exists for this admission");
  const canShowSendDsApproval =
    !isOnlyViewMode &&
    canSendDischargeSummary &&
    !versionsLoading &&
    !isDischargeSummaryNotFound &&
    isGenxIntegratedIpdHospital() &&
    !(isDsAdmittingDoctor && canApproveDischarge) &&
    !isDsDischarged &&
    !isDsApproved &&
    !isDsApprovalPending &&
    // v0.6 — billing-clear locks the DS; sending for approval is over.
    !isDsBillingLocked;
  const canShowApproveDsHeaderAction =
    !isDsLocked &&
    isDsAdmittingDoctor &&
    canApproveDischarge &&
    !versionsNotFound &&
    !hasApprovedLatestEdition &&
    !isDsApproved;

  const refreshDischargeSummary = async () => {
    if (!dsPatientId || !admissionId) return;
    // One retry: the first fetch after idle can hit a cold backend enrichment (observed 15s+)
    // and fail — a silently failed refresh after approve/revoke left the UI on the previous
    // workflow state.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res = await dispatch(
        getDischargeSummaryData({ patientId: dsPatientId, admissionId })
      );
      if (res.payload && !res.error) {
        addDischargeDataToStore(
          pickActiveDischargeDocument(res.payload),
          dispatch
        );
        return;
      }
    }
    message.warning(
      "Could not refresh the summary status — please reload the page."
    );
  };

  const handleOpenDsApprovalModal = () => {
    /**
     * Contract v0.6 §3 — for MAHE, send-for-approval carries NO discharge fields: the
     * type/reason/priority (and planned date/remarks) live only in the Initiate Discharge
     * popup now. The field drawer is skipped entirely — straight to the confirmation popup —
     * and the API call goes out with just the ids (see handleSubmitDsApproval).
     */
    if (isMaheIpd()) {
      setDsApprovalConfirmData({});
      return;
    }
    setDsApprovalModalData({
      ...(patientDetails || {}),
      admissionId,
      patientId: dsPatientId,
      dateOfDischarge:
        actualDischargeSummaryData?.dateOfDischarge ||
        actualDischargeSummaryData?.patientInformation?.dateOfDischarge ||
        patientDetails?.dateOfDischarge,
      timeOfDischarge:
        actualDischargeSummaryData?.timeOfDischarge ||
        actualDischargeSummaryData?.patientInformation?.timeOfDischarge ||
        patientDetails?.timeOfDischarge,
      dischargeType:
        actualDischargeSummaryData?.dischargeType ||
        patientDetails?.dischargeType,
      dischargeSummaryType:
        actualDischargeSummaryData?.dischargeSummaryType ||
        actualDischargeSummaryData?.dischargeType ||
        patientDetails?.dischargeSummaryType ||
        patientDetails?.dischargeType,
      dischargeRemarks:
        actualDischargeSummaryData?.dischargeRemarks ||
        patientDetails?.dischargeRemarks,
    });
  };

  const handleCloseDsApprovalModal = () => {
    setDsApprovalModalData(null);
    setDsApprovalConfirmData(null);
    dischargeConfirmationModalRef?.current?.clearFormData();
  };

  const handleSubmitDsApproval = async () => {
    if (dsApprovalLockRef.current) return;
    dsApprovalLockRef.current = true;
    setIsDsApprovalSubmitting(true);

    if (!dsPatientId || !admissionId) {
      message.warning("Patient or admission ID is missing. Please try again.");
      dsApprovalLockRef.current = false;
      setIsDsApprovalSubmitting(false);
      return;
    }

    try {
      /**
       * Contract v0.6 §3 — a MAHE send-for-approval carries NO discharge fields: just the ids.
       * The discharge codes were collected (required) at Initiate Discharge and are stored
       * TP-side. Other hospitals keep the full payload untouched.
       */
      // TODO(v0.6): re-verify against Pm-IPD's relaxed mark-discharged-approval schema once the
      // BE rework lands (coded to the contract; the BE may still require dischargeType until then).
      let approvalPayload;
      if (isMaheIpd()) {
        approvalPayload = { admissionId, patientId: dsPatientId };
      } else {
        const {
          dischargeType: _dischargeType,
          dischargeSummaryType,
          ...approvalData
        } = dsApprovalConfirmData || {};
        approvalPayload = {
          admissionId,
          patientId: dsPatientId,
          ...approvalData,
          dischargeSummaryType: dischargeSummaryType || _dischargeType,
          remarks:
            dsApprovalConfirmData?.remarks ||
            dsApprovalConfirmData?.dischargeRemarks,
        };
      }
      await dispatch(sendForDischargeApproval(approvalPayload)).unwrap();
      message.success("Discharge summary sent for approval successfully");
      await refreshDischargeSummary();
      await dispatch(
        getDischargeSummaryVersions({ patientId: dsPatientId, admissionId })
      );
      handleCloseDsApprovalModal();
    } catch (error) {
      message.warning(ipdActionErrorMessage(error, "Send for approval failed"));
    } finally {
      setDsApprovalConfirmData(null);
      dsApprovalLockRef.current = false;
      setIsDsApprovalSubmitting(false);
    }
  };

  const handleApproveDs = async () => {
    try {
      await dispatch(
        approveDischargeSummary({ patientId: dsPatientId, admissionId })
      ).unwrap();
      await dispatch(
        getDischargeSummaryVersions({ patientId: dsPatientId, admissionId })
      ).unwrap();
      message.success("Discharge summary approved");
      refreshDischargeSummary();
    } catch (error) {
      message.warning(
        ipdActionErrorMessage(error, "Approve discharge summary failed")
      );
    }
  };

  const submitDsReasonAction = async () => {
    if (!dsReasonAction) return;
    if (dsReasonAction === "cancel" && !dsReasonText.trim()) {
      message.warning("Reason is required.");
      return;
    }
    const payload = {
      patientId: dsPatientId,
      admissionId,
      reason: dsReasonText.trim(),
    };
    try {
      if (dsReasonAction === "revoke") {
        await dispatch(revokeDischargeSummary(payload)).unwrap();
        await dispatch(
          getDischargeSummaryVersions({ patientId: dsPatientId, admissionId })
        ).unwrap();
        message.success("Approval revoked");
      } else {
        await dispatch(cancelDischarge(payload)).unwrap();
        message.success("Discharge cancelled");
      }
      setDsReasonAction(null);
      setDsReasonText("");
      refreshDischargeSummary();
    } catch (error) {
      message.warning(ipdActionErrorMessage(error, "Action failed"));
    }
  };

  // The latest edition (highest version number) is the live/working document. When a draft
  // revision exists it is the latest, so it becomes the default-selected, on-screen edition.
  const dsLatestVersion = versions?.length
    ? Math.max(...versions.map((item) => Number(item.version)))
    : null;

  const handleVersionSelect = async (version) => {
    const selected = versions.find(
      (item) => String(item?.version) === String(version)
    );
    // A latest in-progress Draft/Pending edition is already the live document on this screen.
    // A latest APPROVED edition still opens the read-only version preview, because the DS screen
    // can be in a "Draft" patient-discharge/watermark state while vN itself is approved.
    const selectedStatus = getDsStatusValue(selected?.status);
    if (
      dsLatestVersion != null &&
      Number(version) === dsLatestVersion &&
      selectedStatus !== "approved"
    ) {
      return;
    }
    try {
      const payload = await dispatch(
        getDischargeSummaryHistoryVersion({
          patientId: dsPatientId,
          admissionId,
          version,
        })
      ).unwrap();
      // history/<version> returns the reconstructed summary under `document`.
      const versionDocument =
        payload?.document || payload?.dischargeSummary || payload;
      if (!versionDocument || !Object.keys(versionDocument).length) {
        message.warning("Unable to load selected version");
        return;
      }
      // Contract #30 — an APPROVED edition is printable; every other older edition (e.g. revoked)
      // is view-only. The DRAFT watermark is always stamped on these historical previews.
      const isApprovedVersion =
        getDsStatusValue(selected?.status) === "approved";
      navigate("/ipd/discharge-summary/preview", {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          versionPreview: {
            data: versionDocument,
            version,
            forceDraftWatermark: true,
            allowPrint: isApprovedVersion,
          },
        },
      });
    } catch (error) {
      message.warning(error?.message || "Unable to load selected version");
    }
  };

  const handleCreateDraftRevision = async () => {
    try {
      await dispatch(
        createDraftRevision({ patientId: dsPatientId, admissionId })
      ).unwrap();
      message.success("New discharge summary version created");
      await refreshDischargeSummary();
      await dispatch(getDischargeSummaryVersions({ patientId: dsPatientId, admissionId }));
      handleDischargeSummaryClick();
    } catch (error) {
      message.warning(
        ipdActionErrorMessage(error, "Unable to create new version")
      );
    }
  };

  const handleSendDraftRevision = async () => {
    try {
      await dispatch(
        sendDraftRevision({ patientId: dsPatientId, admissionId })
      ).unwrap();
      message.success("New version sent for approval");
      await dispatch(getDischargeSummaryVersions({ patientId: dsPatientId, admissionId }));
      // Refresh the DS payload too — the revision draft flips Draft → Pending on send, and the
      // edit gate reads its status from actualDischargeSummaryData. Without this the stale "Draft"
      // status keeps the Edit Summary CTA visible after sending.
      await refreshDischargeSummary();
    } catch (error) {
      message.warning(
        ipdActionErrorMessage(error, "Unable to send the new version for approval")
      );
    }
  };

  /**
   * WS-O (#82/#83) — a senior (admitting doctor with DS_APPROVE) approves a new version
   * directly, without a separate "send for approval" step. Pm-IPD's `promoteDraft` refuses a
   * still-`Draft` revision (409 `revision_draft_not_sent`), so a not-yet-sent draft is sent
   * first, then approved — one click for the senior.
   */
  const handleApproveDraftRevision = async () => {
    try {
      if (dsRevisionDraftStatusValue === "draft") {
        await dispatch(
          sendDraftRevision({ patientId: dsPatientId, admissionId })
        ).unwrap();
      }
      await dispatch(
        approveDischargeSummary({ patientId: dsPatientId, admissionId })
      ).unwrap();
      await dispatch(
        getDischargeSummaryVersions({ patientId: dsPatientId, admissionId })
      ).unwrap();
      message.success("New version approved");
      refreshDischargeSummary();
    } catch (error) {
      message.warning(
        ipdActionErrorMessage(error, "Approve new version failed")
      );
    }
  };

  const renderDischargeSummaryHeaderActions = () => {
    if (versionsNotFound || !versions?.length) return null;

    // Sort editions latest-first and default-select the latest (the on-screen working edition).
    const sortedVersions = [...(versions || [])].sort(
      (a, b) => Number(b.version) - Number(a.version)
    );
    return (
      <div className="ipd-ds-header-actions">
        <div className="ipd-ds-header-actions-inner">
          {!versionsNotFound && versions?.length > 0 && (
            <Select
              className="ipd-ds-version-select"
              loading={versionsLoading}
              placeholder="Select version"
              value={dsLatestVersion}
              onSelect={handleVersionSelect}
              optionLabelProp="selectedLabel"
              popupMatchSelectWidth={false}
              popupClassName="ipd-ds-version-select-dropdown"
              options={sortedVersions.map((item) => ({
                value: item.version,
                selectedLabel: `v${item.version}`,
                label: `${
                  `v${item.version}`
                } · ${getDsStatusLabel(item.status)}`,
              }))}
            />
          )}
          {!versionsNotFound && (
            <Tag
              className="ipd-ds-status-tag"
              color={getDsStatusColor(dsDisplayStatus, isDsDischarged)}
            >
              {getDsStatusLabel(dsDisplayStatus, isDsDischarged)}
            </Tag>
          )}
        </div>
      </div>
    );
  };

  const renderDischargeSummaryHeaderCTA = () => {
    if (versionsNotFound) return null;

    const hasPrimary = !!dsHeaderPrimaryAction;
    const hasMore = dsMoreActions.length > 0;
    if (!hasPrimary && !hasMore) return null;

    return (
      <div className="ipd-ds-header-cta-group">
        {hasPrimary && (
          <Button
            className="btn btn-primary3 btn-41 px-4 ipd-ds-header-primary-cta"
            onClick={dsHeaderPrimaryAction.onClick}
            loading={isDsApprovalSubmitting}
            disabled={isDsApprovalSubmitting}
          >
            {dsHeaderPrimaryAction.label}
          </Button>
        )}
        {hasMore && (
          <Dropdown
            trigger={["click"]}
            menu={{ items: dsMoreActions }}
            placement="bottomRight"
          >
            <button
              type="button"
              className="ipd-ds-header-more"
              aria-label="More actions"
            >
              <MoreOutlined />
            </button>
          </Dropdown>
        )}
      </div>
    );
  };

  /**
   * Contract v0.6 §2.1 — the same freeze the discharge summary gets, shown on the clinical
   * modules so a doctor understands why add/edit/delete disappeared rather than reading it as a
   * bug. Wording mirrors the DS banner; `isOnlyViewMode` already carries both triggers.
   */
  const renderRecordLockedBanner = (recordLabel) => {
    if (!isOnlyViewMode) return null;
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          margin: "0 0 12px 0",
          padding: "8px 12px",
          borderRadius: 6,
          background: "#f5f7fb",
          color: "#344054",
          fontSize: 13,
        }}
      >
        <i className="icon-info fs-16" style={{ color: "#A2A2A8" }} />
        <span>
          {isDsDischarged
            ? `Patient discharged — ${recordLabel} is view & print only`
            : `Hospital billing is cleared — ${recordLabel} is locked (print only)`}
        </span>
      </div>
    );
  };

  const renderDischargeSummarySharedHeaderSlot = () => {
    const headerMeta = renderDischargeSummaryHeaderActions();
    const headerCTA = renderDischargeSummaryHeaderCTA();
    if (!headerMeta && !headerCTA) return null;

    return (
      <div className="ipd-ds-shared-header-slot">
        {headerMeta || <span />}
        {headerCTA}
      </div>
    );
  };

  /**
   * IPD UI v2 switch points (docs/ipd-v2/SPEC.md, section 11). Each case renders its v2 surface
   * with every prop and handler the legacy case uses. The ToolbarActions blocks below are
   * verbatim copies of the legacy cases' blocks: keep them in step with renderContent.
   * Returns undefined for cases v2 does not own, so renderContent falls through to legacy.
   */
  const renderContentV2 = (activeItem) => {
    const lockStateFor = (recordLabel) => ({
      locked: isOnlyViewMode,
      discharged: isDsDischarged,
      recordLabel,
    });
    const workspace = (node) => (
      <WorkspaceContentV2 activeItemId={activeItem?.id}>{node}</WorkspaceContentV2>
    );
    // v2 record-locked notice: the legacy renderRecordLockedBanner condition and wording on a
    // Tesseract Alert (em dash re-punctuated). Legacy mode keeps renderRecordLockedBanner.
    const lockedNoticeFor = (recordLabel) =>
      isOnlyViewMode ? (
        <RecordLockedNoticeV2
          recordLabel={recordLabel}
          discharged={isDsDischarged}
        />
      ) : null;
    switch (activeItem?.id) {
      case "assessment": {
        const printChoices =
          isWriteNotesEnabled && hasWrittenNotes(assessmentsData, "assessment")
            ? versionChoicesFor(assessmentsData, "assessment")
            : null;
        return workspace(
          <AssessmentPreviewV2
            patientDetails={patientDetails}
            patient_data={patient_data}
            fromTab={fromTab}
            isEditable={isEditable}
            isOnlyViewMode={isOnlyViewMode}
            isWriteNotesEnabled={isWriteNotesEnabled}
            assessmentsData={assessmentsData}
            lockedBanner={lockedNoticeFor("the assessment form")}
            lockState={lockStateFor("the assessment form")}
            onPrintPreview={handleAssessmentPrintPreview}
            onPrint={handleAssessmentPrint}
            onSettings={handleCustomizeClick}
            onDownload={handleAssessmentDownload}
            onEditTyped={handleEditAssessmentTyped}
            printChoices={printChoices}
            toolbar={
              !isWriteNotesEnabled && (
                <div className="ipd-toolbar-edit-custom-print-download">
                  <ToolbarActions
                    showEditForm={!isOnlyViewMode}
                    onEdit={handleEditAssessmentTyped}
                    onPrintPreview={handleAssessmentPrintPreview}
                    onPrint={handleAssessmentPrint}
                    onSettings={handleCustomizeClick}
                    onDownload={handleAssessmentDownload}
                    printChoices={printChoices}
                  />
                </div>
              )
            }
          />
        );
      }
      case "progress": {
        const printChoices =
          isWriteNotesEnabled &&
          hasWrittenNotes(getProgressNotesDataForOutput(), "progress")
            ? versionChoicesFor(getProgressNotesDataForOutput(), "progress")
            : null;
        return workspace(
          <ProgressNotesPreviewV2
            progressNotes={progressNotes}
            filteredProgressNotes={filteredProgressNotes}
            patientDetails={patientDetails}
            fromTab={fromTab}
            patient_data={patient_data}
            isWriteNotesEnabled={isWriteNotesEnabled}
            lockedBanner={lockedNoticeFor("progress notes")}
            lockState={lockStateFor("progress notes")}
            onPrintPreview={handleProgressNotesPrintPreview}
            onPrint={handleProgressNotesPrint}
            onSettings={handleCustomizeClick}
            onDownload={handleProgressNotesDownload}
            printChoices={printChoices}
            toolbar={
              <div className="ipd-toolbar-edit-custom-print-download">
                <ToolbarActions
                  showEditForm={false}
                  onPrintPreview={handleProgressNotesPrintPreview}
                  onPrint={handleProgressNotesPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleProgressNotesDownload}
                  printChoices={printChoices}
                />
              </div>
            }
          />
        );
      }
      case "consultantNotes": {
        const printChoices =
          isWriteNotesEnabled && hasWrittenNotes(consultantNotes, "consultantNotes")
            ? versionChoicesFor(consultantNotes, "consultantNotes")
            : null;
        return workspace(
          <ConsultantNotesPreviewV2
            isWriteNotesEnabled={isWriteNotesEnabled}
            lockedBanner={lockedNoticeFor("consultant notes")}
            lockState={lockStateFor("consultant notes")}
            onPrintPreview={handleConsultantNotesPrintPreview}
            onPrint={handleConsultantNotesPrint}
            onSettings={handleCustomizeClick}
            onDownload={handleConsultantNotesDownload}
            printChoices={printChoices}
            toolbar={
              <div className="ipd-toolbar-edit-custom-print-download">
                <ToolbarActions
                  showEditForm={false}
                  onPrintPreview={handleConsultantNotesPrintPreview}
                  onPrint={handleConsultantNotesPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleConsultantNotesDownload}
                  printChoices={printChoices}
                />
              </div>
            }
          />
        );
      }
      case "labResults":
        return workspace(<LabResultsV2 />);
      case "records":
        return workspace(
          <MedicalRecordsV2
            medicalRecords={medicalRecords}
            setUploadDocDrawer={setUploadDocDrawer}
            setFilesData={setFilesData}
            handleUploadDocPopup={handleUploadDocPopup}
            setIsEditDocument={setIsEditDocument}
            handleDrawerUploadDoc={handleDrawerUploadDoc}
            patientId={patientId}
            admissionId={admissionId}
          />
        );
      case "otNotes": {
        const printChoices =
          isWriteNotesEnabled && hasWrittenNotes(getOtNotesDataForOutput(), "otNotes")
            ? versionChoicesFor(getOtNotesDataForOutput(), "otNotes")
            : null;
        return workspace(
          <OtNotesPreviewV2
            isWriteNotesEnabled={isWriteNotesEnabled}
            lockedBanner={lockedNoticeFor("OT notes")}
            lockState={lockStateFor("OT notes")}
            onAddOtNotes={handleAddOtNotesClick}
            onPrintPreview={handleOTNotesPrintPreview}
            onPrint={handleOTNotesPrint}
            onSettings={handleCustomizeClick}
            onDownload={handleOTNotesDownload}
            printChoices={printChoices}
            toolbar={
              <div className="ipd-toolbar-edit-custom-print-download no-edit">
                <ToolbarActions
                  showEditForm={false}
                  onEdit={handleAddOtNotesClick}
                  onPrintPreview={handleOTNotesPrintPreview}
                  onPrint={handleOTNotesPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleOTNotesDownload}
                  printChoices={printChoices}
                />
              </div>
            }
          />
        );
      }
      case "crossReferral": {
        const printChoices =
          isWriteNotesEnabled && hasWrittenNotes(crossReferralData, "crossReferral")
            ? versionChoicesFor(crossReferralData, "crossReferral")
            : null;
        return workspace(
          <CrossReferralPreviewV2
            isWriteNotesEnabled={isWriteNotesEnabled}
            canEditReferredPatientDetails={canEditReferredPatientDetails}
            lockedBanner={lockedNoticeFor("cross referral")}
            lockState={lockStateFor("cross referral")}
            onAddCrossReferral={handleAddCrossReferralClick}
            onPrintPreview={handleCrossReferralPrintPreview}
            onPrint={handleCrossReferralPrint}
            onSettings={handleCustomizeClick}
            onDownload={handleCrossReferralDownload}
            printChoices={printChoices}
            toolbar={
              <div className="ipd-toolbar-edit-custom-print-download no-edit">
                <ToolbarActions
                  editBtnText="Add/Edit Details"
                  // Write Notes header / empty CTA owns add when the flag is on.
                  showEditForm={
                    canEditReferredPatientDetails && !isWriteNotesEnabled
                  }
                  onEdit={handleAddCrossReferralClick}
                  onPrintPreview={handleCrossReferralPrintPreview}
                  onPrint={handleCrossReferralPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleCrossReferralDownload}
                  printChoices={printChoices}
                />
              </div>
            }
          />
        );
      }
      case "dischargeSummary": {
        const isWrittenView =
          isWriteNotesEnabled && dischargeView === DISCHARGE_VIEWS.WRITTEN;
        const showOnlyEditForm = false;
        const onDischargeSummaryPrint = () => {
          dischargeSummaryReadonlyRef?.current?.handlePrintClick();
        };
        const onDischargeSummaryDownload = async () => {
          try {
            const currentSettings = printSettings?.dischargeSummary;
            if (!currentSettings) return;
            await downloadModule(
              "dischargeSummary",
              printSettings,
              patientDetails,
              actualDischargeSummaryData
            );
          } catch (e) {
            console.error("Error downloading discharge summary:", e);
          }
        };
        // Legacy condition (isDsLocked) and wording (isDsFrozen picks the sentence).
        const lockNotice = isDsLocked && (
          <RecordLockedNoticeV2
            recordLabel="summary"
            lockedLabel="the summary"
            discharged={isDsFrozen}
          />
        );
        return workspace(
          <DischargeSummaryPreviewV2
            view={isWrittenView ? "written" : "typed"}
            isWriteNotesEnabled={isWriteNotesEnabled}
            dischargeView={dischargeView}
            lockNotice={lockNotice}
            isDsLocked={isDsLocked}
            isDsFrozen={isDsFrozen}
            isLegalHold={isLegalHold}
            isDsActiveEditionEditable={isDsActiveEditionEditable}
            dsCanPrint={dsCanPrint}
            isOnlyViewMode={isOnlyViewMode}
            patientDetails={patientDetails}
            patient_data={patient_data}
            fromTab={fromTab}
            dsActiveDocument={dsActiveDocument}
            hasActiveRevisionDraft={hasActiveRevisionDraft}
            dischargeSummaryReadonlyRef={dischargeSummaryReadonlyRef}
            actualDischargeSummaryData={actualDischargeSummaryData}
            printSettings={printSettings}
            onEdit={handleDischargeSummaryClick}
            onPrintPreview={handleDischargeSummaryPrintPreview}
            onPrint={onDischargeSummaryPrint}
            onSettings={handleCustomizeClick}
            onDownload={onDischargeSummaryDownload}
            toolbar={
              isWrittenView
                ? null
                : Object.keys(actualDischargeSummaryData)?.length && (
                    <div
                      className={`ipd-toolbar-edit-custom-print-download ${
                        showOnlyEditForm
                          ? "ipd-toolbar-edit-custom-print-download-discharge"
                          : ""
                      }`}
                    >
                      <ToolbarActions
                        editBtnText={"Edit Summary"}
                        isEditDisabled={isLegalHold}
                        editDisabledTooltip="This admission is under MRD legal hold"
                        showOnlyEditForm={showOnlyEditForm}
                        showEditForm={
                          !isOnlyViewMode &&
                          !isDsLocked &&
                          isDsActiveEditionEditable
                        }
                        onEdit={handleDischargeSummaryClick}
                        showPreview={dsCanPrint}
                        showPrint={dsCanPrint}
                        showSettings={dsCanPrint}
                        showDownload={dsCanPrint}
                        onPrintPreview={handleDischargeSummaryPrintPreview}
                        onPrint={onDischargeSummaryPrint}
                        onSettings={handleCustomizeClick}
                        onDownload={onDischargeSummaryDownload}
                        showMoreActions={false}
                      />
                    </div>
                  )
            }
          />
        );
      }
      case "activityLogs":
        return workspace(<ActivityLogsV2 logs={activityLogs?.data || []} />);
      default:
        return undefined;
    }
  };

  const renderContent = (activeItem) => {
    if (isIpdUiV2) {
      const v2Content = renderContentV2(activeItem);
      if (v2Content !== undefined) return v2Content;
    }
    switch (activeItem?.id) {
      case "assessment":
        return (
          <>
            <div className="ipd-adm-assess-container-readable ipd-assessment-scroll">
              {renderRecordLockedBanner("the assessment form")}
              {isWriteNotesEnabled ? (
                <AssessmentWriteView
                  patientDetails={patientDetails}
                  patient_data={patient_data}
                  fromTab={fromTab}
                  isEditable={isEditable}
                  isOnlyViewMode={isOnlyViewMode}
                  onPrintPreview={handleAssessmentPrintPreview}
                  onPrint={handleAssessmentPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleAssessmentDownload}
                  onEditTyped={handleEditAssessmentTyped}
                />
              ) : (
                <AssessmentsForm isEditable={isEditable} />
              )}
            </div>
            {!isWriteNotesEnabled && (
              <div className="ipd-toolbar-edit-custom-print-download">
                <ToolbarActions
                  showEditForm={!isOnlyViewMode}
                  onEdit={handleEditAssessmentTyped}
                  onPrintPreview={handleAssessmentPrintPreview}
                  onPrint={handleAssessmentPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleAssessmentDownload}
                  printChoices={
                    isWriteNotesEnabled &&
                    hasWrittenNotes(assessmentsData, "assessment")
                      ? versionChoicesFor(assessmentsData, "assessment")
                      : null
                  }
                />
              </div>
            )}
          </>
        );
      case "progress":
        return (
          <div className="ipd-progress-notes-view-container">
            {renderRecordLockedBanner("progress notes")}
            <ProgressNotesView
              progressNotes={progressNotes}
              filteredProgressNotes={filteredProgressNotes}
              patientDetails={patientDetails}
              fromTab={fromTab}
              patient_data={patient_data}
            />
            <div className="ipd-toolbar-edit-custom-print-download">
              <ToolbarActions
                showEditForm={false}
                // onEdit={handleAddAssessmentClick}
                onPrintPreview={handleProgressNotesPrintPreview}
                onPrint={handleProgressNotesPrint}
                onSettings={handleCustomizeClick}
                onDownload={handleProgressNotesDownload}
                printChoices={
                  isWriteNotesEnabled &&
                  hasWrittenNotes(getProgressNotesDataForOutput(), "progress")
                    ? versionChoicesFor(
                        getProgressNotesDataForOutput(),
                        "progress"
                      )
                    : null
                }
              />
            </div>
          </div>
        );
      case "consultantNotes":
        return (
          <div className="ipd-adm-assess-container-readable">
            {renderRecordLockedBanner("consultant notes")}
            <ConsultantNotesTimeline />
            <div className="ipd-toolbar-edit-custom-print-download">
              <ToolbarActions
                showEditForm={false}
                onPrintPreview={handleConsultantNotesPrintPreview}
                onPrint={handleConsultantNotesPrint}
                onSettings={handleCustomizeClick}
                onDownload={handleConsultantNotesDownload}
                printChoices={
                  isWriteNotesEnabled &&
                  hasWrittenNotes(consultantNotes, "consultantNotes")
                    ? versionChoicesFor(consultantNotes, "consultantNotes")
                    : null
                }
              />
            </div>
          </div>
        );
      case "labResults":
        return (
          <div className="ipd-adm-assess-container-readable">
            {/* <LabResultsV2 /> */}
            <GenxLabResults />
          </div>
        );
      case "records":
        return (
          <div className="ipd-adm-assess-container-readable">
            <VisitMedicalRecords
              isIPDFlow={true}
              ipdRecords={medicalRecords}
              filesData={medicalRecords}
              setUploadDocDrawer={setUploadDocDrawer}
              setFilesData={setFilesData}
              handleUploadDocPopup={handleUploadDocPopup}
              setIsEditDocument={setIsEditDocument}
              handleDrawerUploadDoc={handleDrawerUploadDoc}
              patientId={patientId}
              admissionId={admissionId}
            />
          </div>
        );
      case "otNotes":
        return (
          <div className="ipd-adm-assess-container-readable">
            {renderRecordLockedBanner("OT notes")}
            <OtNotesTimeline />
            <div className="ipd-toolbar-edit-custom-print-download no-edit">
              <ToolbarActions
                showEditForm={false}
                onEdit={handleAddOtNotesClick}
                onPrintPreview={handleOTNotesPrintPreview}
                onPrint={handleOTNotesPrint}
                onSettings={handleCustomizeClick}
                onDownload={handleOTNotesDownload}
                printChoices={
                  isWriteNotesEnabled &&
                  hasWrittenNotes(getOtNotesDataForOutput(), "otNotes")
                    ? versionChoicesFor(getOtNotesDataForOutput(), "otNotes")
                    : null
                }
              />
            </div>
          </div>
        );
      case "crossReferral":
        return (
          <div className="ipd-adm-assess-container-readable">
            {renderRecordLockedBanner("cross referral")}
            <CrossReferralTimeline />
            <div className="ipd-toolbar-edit-custom-print-download no-edit">
              <ToolbarActions
                editBtnText="Add/Edit Details"
                // Write Notes header / empty CTA owns add when the flag is on.
                showEditForm={
                  canEditReferredPatientDetails && !isWriteNotesEnabled
                }
                onEdit={handleAddCrossReferralClick}
                onPrintPreview={handleCrossReferralPrintPreview}
                onPrint={handleCrossReferralPrint}
                onSettings={handleCustomizeClick}
                onDownload={handleCrossReferralDownload}
                printChoices={
                  isWriteNotesEnabled &&
                  hasWrittenNotes(crossReferralData, "crossReferral")
                    ? versionChoicesFor(crossReferralData, "crossReferral")
                    : null
                }
              />
            </div>
          </div>
        );
      case "dischargeSummary":
        if (
          isWriteNotesEnabled &&
          dischargeView === DISCHARGE_VIEWS.WRITTEN
        ) {
          return (
            <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
              {isDsLocked && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    margin: "0 0 12px 0",
                    padding: "8px 12px",
                    borderRadius: 6,
                    background: "#f5f7fb",
                    color: "#344054",
                    fontSize: 13,
                  }}
                >
                  <i className="icon-info fs-16" style={{ color: "#A2A2A8" }} />
                  <span>
                    {isDsFrozen
                      ? "Patient discharged — summary is view & print only"
                      : "Hospital billing is cleared — the summary is locked (print only)"}
                  </span>
                </div>
              )}
              <DischargeWrittenView
                patientDetails={patientDetails}
                patient_data={patient_data}
                fromTab={fromTab}
                readOnly={isOnlyViewMode || isDsLocked}
              />
            </div>
          );
        }
        // const showOnlyEditForm = !isAdmittingDoctor && !patientDetails?.isDischarged;
        const showOnlyEditForm = false;
        // Contract v0.6 — the DS overflow (⋮) actions and the primary CTA both live in the shared
        // header slot; the bottom toolbar keeps only edit/print/preview/download.
        // The in-progress edition cannot be "viewed" from history — it is the live document.
        return (
          <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
            {isDsLocked && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  margin: "0 0 12px 0",
                  padding: "8px 12px",
                  borderRadius: 6,
                  background: "#f5f7fb",
                  color: "#344054",
                  fontSize: 13,
                }}
              >
                <i className="icon-info fs-16" style={{ color: "#A2A2A8" }} />
                <span>
                  {isDsFrozen
                    ? "Patient discharged — summary is view & print only"
                    : "Hospital billing is cleared — the summary is locked (print only)"}
                </span>
              </div>
            )}
            <DayWiseDiagnosisComparison data={dsActiveDocument} />
            <DischargeSummaryReadonly
              ref={dischargeSummaryReadonlyRef}
              data={hasActiveRevisionDraft ? dsActiveDocument : undefined}
              forceDraftWatermark={hasActiveRevisionDraft}
            />
            {Object.keys(actualDischargeSummaryData)?.length && (
              <div
                className={`ipd-toolbar-edit-custom-print-download ${
                  showOnlyEditForm
                    ? "ipd-toolbar-edit-custom-print-download-discharge"
                    : ""
                }`}
              >
                <ToolbarActions
                  editBtnText={"Edit Summary"}
                  isEditDisabled={isLegalHold}
                  editDisabledTooltip="This admission is under MRD legal hold"
                  showOnlyEditForm={showOnlyEditForm}
                  showEditForm={
                    !isOnlyViewMode &&
                    !isDsLocked &&
                    isDsActiveEditionEditable
                  }
                  onEdit={handleDischargeSummaryClick}
                  showPreview={dsCanPrint}
                  showPrint={dsCanPrint}
                  showSettings={dsCanPrint}
                  showDownload={dsCanPrint}
                  onPrintPreview={handleDischargeSummaryPrintPreview}
                  onPrint={() => {
                    dischargeSummaryReadonlyRef?.current?.handlePrintClick();
                  }}
                  onSettings={handleCustomizeClick}
                  onDownload={async () => {
                    try {
                      const currentSettings = printSettings?.dischargeSummary;
                      if (!currentSettings) return;
                      await downloadModule(
                        "dischargeSummary",
                        printSettings,
                        patientDetails,
                        actualDischargeSummaryData
                      );
                    } catch (e) {
                      console.error("Error downloading discharge summary:", e);
                    }
                  }}
                  showMoreActions={false}
                />
              </div>
            )}
          </div>
        );
      case "opd":
        return (
          // <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
          //   <DischargeSummaryReadonly ref={dischargeSummaryReadonlyRef} />
          //   {Object.keys(actualDischargeSummaryData)?.length && (
          //     <div className="ipd-toolbar-edit-custom-print-download">
          //       <ToolbarActions
          //         editBtnText={"Edit Summary"}
          //         showEditForm={!isOnlyViewMode}
          //         onEdit={handleDischargeSummaryClick}
          //         onPrintPreview={handleDischargeSummaryPrintPreview}
          //         onPrint={() => {
          //           dischargeSummaryReadonlyRef?.current?.handlePrintClick();
          //         }}
          //         onSettings={handleCustomizeClick}
          //         onDownload={() => console.log("Download")}
          //       />
          //     </div>
          //   )}
          // </div>
          <PatientDetails isIPD={true} />
          // <div>hello</div>
        );
      case "activityLogs":
        return <ActivityLogs logs={activityLogs?.data || []} />;
      case "billing":
        return (
          <AdmissionBilling
            patientDetails={patientDetails}
            patient_data={patientDetails || patient_data}
            fromTab={fromTab}
            shouldOpenCreateBill={shouldOpenCreateBill}
            onDrawerOpened={() => setShouldOpenCreateBill(false)}
            totalAdvanceBalance={totalAdvanceBalance}
            onTotalAdvanceBalanceChange={setTotalAdvanceBalance}
            shouldOpenAddAdvance={shouldOpenAddAdvance}
            onAddAdvanceDrawerOpened={() => setShouldOpenAddAdvance(false)}
          />
        );
      case "certificate":
        return (
          <div className="ipd-adm-assess-container-readable">
            <CertificateDetails
              patient_data={certificatePatientData}
              openCreateDrawer={shouldOpenCertificateCreate}
              onCreateDrawerOpened={() => setShouldOpenCertificateCreate(false)}
            />
          </div>
        );
      default:
        return null;
    }
  };

  const renderLoader = () => {
    return (
      <div className="patient-details-form-loader">
        <Spin indicator={<LoadingOutlined style={{ fontSize: 22 }} spin />} />
      </div>
    );
  };

  // WS-O (#82/#83) — a draft revision on an approved DS. A senior (admitting doctor with
  // DS_APPROVE) approves it directly; anyone else with DS_SEND sends a not-yet-sent draft
  // for approval. Both surface as the header primary CTA.
  const dsDraftRevisionStatus = dsRevisionDraftStatus;
  // A missing draft (versions API returns draft: null) must NOT count as actionable —
  // getDsStatusValue(null) falls back to "draft", which previously kept the approve/send
  // CTAs alive after the latest edition was already approved.
  const hasActionableDraftRevision =
    !isDsLocked &&
    !!dsRevisionDraftStatus &&
    ["draft", "pending"].includes(getDsStatusValue(dsDraftRevisionStatus));
  const isDsSeniorApprover = isDsAdmittingDoctor && canApproveDischarge;

  const dsHeaderPrimaryAction = canShowSendDsApproval
    ? {
        label: "Send for Approval",
        onClick: handleOpenDsApprovalModal,
      }
    : canShowApproveDsHeaderAction
    ? {
        label: "Approve Discharge Summary",
        onClick: handleApproveDs,
      }
    : hasActionableDraftRevision && isDsSeniorApprover
    ? {
        label: "Approve Discharge Summary",
        onClick: handleApproveDraftRevision,
      }
    : hasActionableDraftRevision &&
      canSendDischargeSummary &&
      getDsStatusValue(dsDraftRevisionStatus) === "draft"
    ? {
        label: "Send New Version For Approval",
        onClick: handleSendDraftRevision,
      }
    : null;

  // DS overflow (⋮) actions — surfaced in the header next to the primary CTA. Contract v0.6 —
  // every mutating action is withheld once billing clears (§2.1) or the admission is discharged
  // (§4a); approving a revision is the primary CTA, not here.
  const dsMoreActions = isDsLocked
    ? []
    : [
        isDsAdmittingDoctor &&
          canRevokeDischarge &&
          isDsApproved &&
          // Only when the LATEST edition is the approved document — not while a newer revision is
          // Draft/Pending (and Revoked latest already makes isDsApproved false).
          !hasActiveRevisionDraft && {
            key: "revoke-ds",
            label: "Revoke Approval",
            onClick: () => {
              setDsReasonAction("revoke");
              setDsReasonText("");
            },
          },
        isDsAdmittingDoctor &&
          canCancelDischarge &&
          isPatientInDischargeQueue && {
            key: "cancel-ds",
            label: "Cancel Discharge",
            onClick: () => {
              setDsReasonAction("cancel");
              setDsReasonText("");
            },
          },
        isDsApproved &&
          canEditDischargeSummary &&
          !hasActionableDraftRevision && {
            key: "create-draft-revision",
            label: "Create New Version",
            onClick: handleCreateDraftRevision,
          },
      ].filter(Boolean);

  const patientDetailsMenu = IPD.PATIENT_DETAILS_MENU.filter(
    (item) =>
      (item.id !== "certificate" || isIpdCertificateEnabled) &&
      (item.id !== "billing" || !isGenxIntegratedIpdHospital())
  ).map((item) => {
    const hasNeoData = neoMenuIdSet.has(item.id);
    const isDischargeSummaryMenu = item.id === "dischargeSummary";
    return {
      ...item,
      showAddCTA: isDischargeSummaryMenu ? false : item.showAddCTA,
      ctaText: item.ctaText,
      ctaClick: handleEmptyCtaClick?.[item.id],
      isActive: item.id === activeMenuItem,
      showAddOption: !isOnlyViewMode,
      showDot: hasNeoData,
      hasData: hasNeoData,
    };
  });

  const activePatientDetailsMenuItem = patientDetailsMenu.find(
    (item) => item.id === activeMenuItem
  );
  const WRITE_NOTES_FORM_KEYS = [
    "progress",
    "consultantNotes",
    "otNotes",
    "assessment",
    "crossReferral",
  ];
  const isWriteNotesForm = WRITE_NOTES_FORM_KEYS.includes(activeMenuItem);
  // Single-entry forms (e.g. Admission Assessment) already have one record —
  // no header "+ Write Form" once data exists; empty state still offers Write|Type.
  const isSingleEntryWriteForm = !!TAB_RX_FORMS[activeMenuItem]?.singleEntry;
  // Header CTA when notes already exist (multi-entry forms only).
  const showWriteNotesHeaderCta =
    isWriteNotesEnabled &&
    isWriteNotesForm &&
    !isSingleEntryWriteForm &&
    !isOnlyViewMode &&
    isDataPresent;
  // Empty-state Write | Type dropdown (replaces remote "+ Add …" button).
  const showWriteNotesEmptyCta =
    isWriteNotesEnabled &&
    isWriteNotesForm &&
    !isOnlyViewMode &&
    !isDataPresent &&
    !isLoading;
  const canShowAddCTA =
    activeMenuItem === "dischargeSummary"
      ? false
      : showWriteNotesHeaderCta || showWriteNotesEmptyCta
      ? false
      : !isOnlyViewMode &&
        !!activePatientDetailsMenuItem?.showAddCTA &&
        isDataPresent &&
        (activeMenuItem !== "certificate" ||
          (patientCertificateList?.length ?? 0) > 0);

  const renderWriteNotesEmpty = () => {
    const menuItem = IPD.PATIENT_DETAILS_MENU.find(
      (item) => item.id === activeMenuItem
    );
    return (
      <WriteNotesEmptyState
        formKey={activeMenuItem}
        formTitle={menuItem?.name || menuItem?.mainHeading}
        emptyStateText={menuItem?.emptyStateText}
        onSelect={(mode) => startEntry(activeMenuItem, mode)}
      />
    );
  };

  const contentHeaderActions = () => {
    if (activeMenuItem === "dischargeSummary") {
      if (!isWriteNotesEnabled) {
        return renderDischargeSummarySharedHeaderSlot();
      }
      return (
        <div className="ipd-ds-header-with-switch">
          <DischargeViewSwitch
            value={dischargeView}
            onChange={onDischargeViewChange}
          />
          {dischargeView === DISCHARGE_VIEWS.SMART
            ? renderDischargeSummarySharedHeaderSlot()
            : null}
        </div>
      );
    }

    if (activeMenuItem === "billing") {
      const patientDataForHeader = patientDetails || patient_data;

      return (
        <BillingHeaderActions
          patientData={patientDataForHeader}
          totalAdvanceBalance={totalAdvanceBalance}
          onTotalAdvanceBalanceChange={setTotalAdvanceBalance}
          onAddAdvanceClick={() => setShouldOpenAddAdvance(true)}
          currentAdmissionId={patientDetails?.admissionId}
          patientDetails={patientDetails}
        />
      );
    }
    // Write Form header CTA — Progress / Consultant / OT, gated by GrowthBook.
    if (showWriteNotesHeaderCta) {
      return (
        <EntryModeButton
          label={`Write ${entryNounFor(activeMenuItem)}`}
          noun={entryNounFor(activeMenuItem)}
          onSelect={(mode) => startEntry(activeMenuItem, mode)}
        />
      );
    }
    return null;
  };

  /**
   * IPD UI v2 workspace chrome (owner: shell). Same decisions as contentHeaderActions above; only
   * the discharge summary version / status / CTA slot is rebuilt (DischargeHeaderSlotV2, same
   * values and handlers). DischargeViewSwitch, BillingHeaderActions and EntryModeButton render
   * unchanged, with the legacy props.
   */
  const renderDischargeSummarySharedHeaderSlotV2 = (
    leading = null,
    { showSlot = true } = {}
  ) => (
    <DischargeHeaderSlotV2
      leading={leading}
      showSlot={showSlot}
      versions={versions}
      versionsLoading={versionsLoading}
      versionsNotFound={versionsNotFound}
      latestVersion={dsLatestVersion}
      onVersionSelect={handleVersionSelect}
      displayStatus={dsDisplayStatus}
      isDischarged={isDsDischarged}
      statusLabelFor={getDsStatusLabel}
      statusColorFor={getDsStatusColor}
      primaryAction={dsHeaderPrimaryAction}
      primaryLoading={isDsApprovalSubmitting}
      moreActions={dsMoreActions}
    />
  );

  // v2 only: the Discharge Summary Written / Smart switch right after the hero title (owner,
  // 07-Dec-2026). Same legacy switch, value and handler; same Write Notes condition.
  const contentHeaderTitleSideV2 = () =>
    activeMenuItem === "dischargeSummary" && isWriteNotesEnabled ? (
      <DischargeHeaderSlotV2
        showSlot={false}
        leading={
          <DischargeViewSwitch
            value={dischargeView}
            onChange={onDischargeViewChange}
          />
        }
      />
    ) : null;

  const contentHeaderActionsV2 = () => {
    if (activeMenuItem === "dischargeSummary") {
      if (!isWriteNotesEnabled) {
        return renderDischargeSummarySharedHeaderSlotV2();
      }
      // The Written / Smart switch sits beside the title (contentHeaderTitleSideV2); the version,
      // CTA and overflow keep the far right, shown in the Smart view only, as before.
      return dischargeView === DISCHARGE_VIEWS.SMART
        ? renderDischargeSummarySharedHeaderSlotV2()
        : null;
    }
    // Same decision order as contentHeaderActions (billing first, then the Write Notes CTA); v2
    // renders the EntryModeButton twin with the legacy props.
    if (activeMenuItem !== "billing" && showWriteNotesHeaderCta) {
      return (
        <EntryModeButtonV2
          label={`Write ${entryNounFor(activeMenuItem)}`}
          noun={entryNounFor(activeMenuItem)}
          onSelect={(mode) => startEntry(activeMenuItem, mode)}
        />
      );
    }
    return contentHeaderActions();
  };

  // v2 twin of renderWriteNotesEmpty: same props, WriteNotesEmptyStateV2 (owner: handwritten).
  const renderWriteNotesEmptyV2 = () => {
    const menuItem = IPD.PATIENT_DETAILS_MENU.find(
      (item) => item.id === activeMenuItem
    );
    return (
      <WriteNotesEmptyStateV2
        formKey={activeMenuItem}
        formTitle={menuItem?.name || menuItem?.mainHeading}
        emptyStateText={menuItem?.emptyStateText}
        onSelect={(mode) => startEntry(activeMenuItem, mode)}
      />
    );
  };

  // Patient ID for the v2 identity bar: UHID when the admission carries one, else the
  // patient unique id (display only).
  const ipdUiV2Uhid = patientDetails?.details?.uhid || patientDetails?.uhid;
  const ipdUiV2Identifier =
    ipdUiV2Uhid ||
    patientDetails?.patient_unique_id ||
    patientDetails?.details?.patient_unique_id ||
    patient_data?.patient_unique_id;

  return (
    <div
      className={`patient-details-neo-menu-dots ${[
        ...neoMenuIdSet,
      ]
        .map((id) => `neo-dot-${id}`)
        .join(" ")}`}
    >
      <Suspense
        fallback={
          <>
            <FullPageLoader />
          </>
        }
      >
        <AnimatePresence mode="wait">
          {open && !!patientData && isIpdUiV2 && (
            <PatientWorkspaceLayoutV2
              key={`patient-details-${menuLayoutKey}`}
              items={patientDetailsMenu}
              onHandleSelect={onHandleSelect}
              onRequestClose={onRequestClose}
              fullName={patientData.fullName}
              gender={patientData.gender}
              age={patientData.age}
              wardBedNumber={patientData.wardBedNumber}
              consultant={patientData.consultant}
              admittedOn={patientData.admittedOn}
              showAbhaLogo={
                !!String(
                  patientDetails?.details?.abha_address || ""
                ).trim() &&
                !!String(
                  patientDetails?.details?.abha_number || ""
                ).trim()
              }
              abhaLogoUrl={abhaLogo}
              identifier={ipdUiV2Identifier}
              identifierLabel={ipdUiV2Uhid ? "UHID" : "Patient ID"}
              renderContent={isDataPresent ? renderContent : null}
              loading={isLoading}
              renderEmpty={showWriteNotesEmptyCta ? renderWriteNotesEmptyV2 : null}
              showAddCTA={canShowAddCTA}
              contentHeaderActions={contentHeaderActionsV2}
              contentHeaderTitleSide={contentHeaderTitleSideV2}
            />
          )}
          {open && !!patientData && !isIpdUiV2 && (
            <PatientDetailsLayout
              key={`patient-details-${menuLayoutKey}`}
              items={patientDetailsMenu}
              onHandleSelect={onHandleSelect}
              onRequestClose={onRequestClose}
              fullName={patientData.fullName}
              gender={patientData.gender}
              age={patientData.age}
              wardBedNumber={patientData.wardBedNumber}
              consultant={patientData.consultant}
              admittedOn={patientData.admittedOn}
              showAbhaLogo={
                !!String(
                  patientDetails?.details?.abha_address || ""
                ).trim() &&
                !!String(
                  patientDetails?.details?.abha_number || ""
                ).trim()
              }
              abhaLogoUrl={abhaLogo}
              renderContent={
                isDataPresent
                  ? renderContent
                  : isLoading
                    ? renderLoader
                    : showWriteNotesEmptyCta
                      ? renderWriteNotesEmpty
                      : null
              }
              showAddCTA={canShowAddCTA}
              contentHeaderActions={contentHeaderActions}
              renderContentHeaderActions={contentHeaderActions}
            />
          )}
          {uploadDocDrawer && (
            <Drawer
              closeIcon={false}
              placement="right"
              bodyStyle={{ backgroundColor: "white" }}
              onClose={handleDeletePopup}
              open={uploadDocDrawer}
              className="modalWidth-700"
              width="auto"
              push={false}
            >
              <UploadDocument
                onClose={handleDeletePopup}
                onDirectClose={handleDrawerUploadDoc}
                handleDrawerUploadDoc={handleDrawerUploadDoc}
                shouldShowDeletePopup={shouldShowDeletePopup}
                setShowDeletePopup={setShowDeletePopup}
                filesData={filesData}
                setFilesData={setFilesData}
                isEditDocument={isEditDocument}
                setIsEditDocument={setIsEditDocument}
                patientData={patientData}
                patient_data_naviagte={patient_data}
                patientDetails={patientDetails}
                handleUploadDocPopup={() =>
                  setShowUploadDocPopup((prev) => !prev)
                }
                // isAppointmentData={true}
                isIPDMedicalRecords={true}
                fromTab={fromTab}
                patientId={patientId}
                admissionId={admissionId}
                overrideDocumentOptions={[
                  { label: "Prescription", value: "prescription" },
                  { label: "Radiology", value: "radiology" },
                  { label: "Pathology", value: "pathology" },
                  { label: "Other", value: "other" },
                ]}
              />
            </Drawer>
          )}
        </AnimatePresence>
        <Modal
          open={!!dsReasonAction}
          title={
            dsReasonAction === "revoke"
              ? "Revoke Approval"
              : "Cancel Discharge"
          }
          okText={dsReasonAction === "revoke" ? "Revoke" : "Cancel Discharge"}
          onOk={submitDsReasonAction}
          onCancel={() => {
            setDsReasonAction(null);
            setDsReasonText("");
          }}
        >
          <Input.TextArea
            rows={4}
            value={dsReasonText}
            onChange={(event) => setDsReasonText(event.target.value)}
            placeholder={
              dsReasonAction === "revoke"
                ? "Reason (optional)"
                : "Reason is required"
            }
          />
        </Modal>
        <DischargeConfirmationModal
          open={dsApprovalModalData}
          ref={dischargeConfirmationModalRef}
          closeClick={handleCloseDsApprovalModal}
          submitClick={setDsApprovalConfirmData}
          dateOfDischarge={dsApprovalModalData?.dateOfDischarge}
          timeOfDischarge={dsApprovalModalData?.timeOfDischarge}
          dischargeType={dsApprovalModalData?.dischargeType}
          dischargeSummaryType={dsApprovalModalData?.dischargeSummaryType}
          dischargeRemarks={dsApprovalModalData?.dischargeRemarks}
          apiToCall="sendForDischargeApproval"
          patientId={dsPatientId}
          admissionId={admissionId}
        />
        <DischargeConfirmationPopup
          apiToCall="sendForDischargeApproval"
          isModalOpen={dsApprovalConfirmData}
          onCancel={() => setDsApprovalConfirmData(null)}
          onConfirm={handleSubmitDsApproval}
          isConfirmLoading={isDsApprovalSubmitting}
        />
        <DischargeVersionPdfModal
          open={historyModalOpen}
          onClose={() => {
            setHistoryModalOpen(false);
            dispatch(clearHistoryVersionData());
          }}
          data={historyVersionData}
          settings={printSettings?.dischargeSummary}
          patientDetails={patientDetails}
          frequencyList={frequencyList}
          timingList={timingList}
          loading={historyLoading}
        />
      </Suspense>
    </div>
  );
};

export default IPDPatientDetails;
