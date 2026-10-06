import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { LoadingOutlined } from "@ant-design/icons";
import {
  Button as TPButton,
  Empty as TPEmpty,
  TesseractThemeProvider,
  TPLibraryIcon,
} from "@dhspl-tatvacare/tesseract-ui";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { IPD } from "../../../utils/locale";
import { GB_IPD_CERTIFICATE } from "../../../utils/constants";
import {
  formatDateToShortMonthYear,
  getPatientInformation,
  getTokenData,
  transformAdmissionToPatient,
} from "../../../utils/utils";
import { AnimatePresence } from "framer-motion";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import "./styles.scss";
import AssessmentsForm from "../assessmentForm/AssessmentsForm";
import ToolbarActions from "../components/ToolbarActions/ToolbarActions";
import { TypedTag } from "../tabRx/components/TypedEntryCard";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { setAgentPatient, clearAgentPatient } from "../doctorAgent";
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
import LabResults from "../labResults/LabResults";
import ProgressNotesView from "../progressNotes/progressNotesView/progressNotesView";
import { getProgressNotes } from "../../../redux/ipd/progressNotesSlice";
import {
  getOtNotesData,
  resetOtNotesForm,
  resetOtNotesToInitialState,
} from "../../../redux/ipd/otNotesSlice";
import MedicalRecords from "../medicalRecords/IPDMedicalRecords";
import { Drawer, Spin, message } from "antd";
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
import {
  getDischargeSummaryData,
  resetActualDischargeSummaryData,
  resetDischargeSummaryData,
  resetDischargeSummaryToInitialState,
  setProvisionalDiagnosis,
} from "../../../redux/ipd/dischargeSummarySlice";
import { addDischargeDataToStore } from "../../../utils/dischargeDataMapper";
import PreviewDischargeSummary from "../dischargeSummary/PreviewDischargeSummary";
import DischargeSummaryReadonly from "../dischargeSummary/DischargeSummaryReadonly";
import FullPageLoader from "../../vaccination/components/Loader";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode";
import PatientDetails from "../../PatientDetails";
import { downloadModule, printModule } from "../utils/printDownload";
import usePrintPreviewSetup from "../../../hooks/usePrintPreviewSetup";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import AdmissionBilling from "../admissionBilling/AdmissionBilling";
import BillingHeaderActions from "../admissionBilling/BillingHeaderActions";
import { fetchAdvanceSetting } from "../../opdBilling/service";
import { setAdvancedSettings } from "../../../redux/billingSlice";
import { fetchActivityLogs } from "../../../redux/ipd/inPatientsSlice";
import ActivityLogs from "./components/ActivityLogs";
import abhaLogo from "../../../assets/images/icons/abha.svg";
import CertificateDetails from "../../../components/medical_certificate/CertificateDetails";
import { useTabRxEntries } from "../tabRx/hooks/useTabRxEntries";
import EntryModeButton from "../tabRx/components/EntryModeButton";
import TabRxEmptyState from "../tabRx/components/TabRxEmptyState";
import TabRxEntryCard from "../tabRx/components/TabRxEntryCard";
import tabRxToast from "../tabRx/components/tabRxToast";
import {
  downloadTabRxEntries,
  previewTabRxEntries,
  printTabRxEntries,
} from "../tabRx/utils/tabRxExport";
import { mapTabRxTimelineItems } from "../tabRx/utils/timeline";
import { isReviewedData } from "../tabRx/review/reviewSchemas";
import {
  ENTRY_MODES,
  TAB_RX_EDITOR_ROUTE,
  TAB_RX_FORMS,
  TAB_RX_REVIEW_ROUTE,
  entryNounFor,
  isTabRxForm,
} from "../tabRx/constants";
import { readView, writeView } from "../tabRx/utils/viewMemory";
import {
  DISCHARGE_VIEWS,
  DischargeViewSwitch,
  DischargeWrittenView,
} from "../tabRx/components/DischargeSummaryActions";

dayjs.extend(customParseFormat);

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

  const { hasAnyData: hasAnyAssessmentData } = useAssessmentSectionVisibility();

  const { assessmentsData, assessmentsFilledByData } = useSelector(
    (state) => state.assessment
  );
  const consultantNotesState = useSelector((state) => state.consultantNotes);
  const { consultantNotes } = consultantNotesState;
  const {
    otNotesData,
    filteredOtNotesData,
    currentFilterRange: otNotesFilterRange,
  } = useSelector((state) => state.otNotes);
  const { progressNotes, filteredProgressNotes, currentFilterRange } =
    useSelector((state) => state.progressNotes);
  const { medicalRecords } = useSelector((state) => state.medicalRecords);
  const { crossReferralData } = useSelector((state) => state.crossReferral);
  const { dischargeSummaryData, actualDischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const { printSettings } = useSelector((state) => state.printSettings);
  const { activityLogs } = useSelector((state) => state.inPatients || {});
  const { frequencyList, timingList, patientCertificateList } = useSelector((state) => state.doctors);
  const [open, setOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMenuItem, setActiveMenuItem] = useState("assessment");
  const [patientData, setPatientData] = useState(null);
  const [shouldOpenCreateBill, setShouldOpenCreateBill] = useState(false);
  const isOnlyViewMode = useOnlyViewMode();
  const isIpdCertificateEnabled = useFeatureIsOn(GB_IPD_CERTIFICATE);

  // Medical records states
  const [uploadDocDrawer, setUploadDocDrawer] = useState(false);
  const [medicalReportDrawer, setMedicalReportDrawer] = useState(false);
  const [filesData, setFilesData] = useState([]);
  const [isEditDocument, setIsEditDocument] = useState(false);
  const [shouldShowDeletePopup, setShowDeletePopup] = useState(false);
  const [shouldShowUploadDocPopup, setShowUploadDocPopup] = useState(false);
  const dischargeSummaryReadonlyRef = useRef(null);
  // Read synchronously: the written-entry cards decide author-only actions from
  // it on their first render.
  const [user_id] = useState(() => {
    try {
      return getTokenData()?.user_id ?? null;
    } catch (e) {
      return null;
    }
  });
  const [totalAdvanceBalance, setTotalAdvanceBalance] = useState(null);
  const [shouldOpenAddAdvance, setShouldOpenAddAdvance] = useState(false);
  const [shouldOpenCertificateCreate, setShouldOpenCertificateCreate] = useState(false);
  // The typed assessment could not be fetched (network / server error). The page
  // then asks to retry instead of offering a new entry over one that may exist.
  const [assessmentLoadFailed, setAssessmentLoadFailed] = useState(false);
  const [assessmentReloadKey, setAssessmentReloadKey] = useState(0);
  // Discharge Summary tab: Digital (the summary document, default) or Written.
  // Remembered per admission for the session (coming back from writing keeps it).
  const dischargeViewKey = `discharge:${patientDetails?.admissionId || ""}`;
  const [dischargeView, setDischargeViewState] = useState(
    () => readView(dischargeViewKey, Object.values(DISCHARGE_VIEWS)) || DISCHARGE_VIEWS.SMART
  );
  const setDischargeView = (v) => {
    setDischargeViewState(v);
    writeView(dischargeViewKey, v);
  };
  // Date filter of each timeline form, so page-level output of written notes
  // follows what the doctor is looking at.
  const [timelineRanges, setTimelineRanges] = useState({});
  const rangeSetters = useMemo(() => {
    const setterFor = (formKey) => (range) =>
      setTimelineRanges((prev) =>
        prev[formKey] === range ? prev : { ...prev, [formKey]: range }
      );
    return {
      progress: setterFor("progress"),
      consultantNotes: setterFor("consultantNotes"),
      otNotes: setterFor("otNotes"),
      crossReferral: setterFor("crossReferral"),
    };
  }, []);

  const dispatch = useDispatch();

  // Handwritten (TabRx) entries for this admission, all forms. Live: refreshes when
  // an entry is saved or background digitization finishes.
  const {
    entries: tabRxEntries,
    loaded: tabRxLoaded,
    error: tabRxError,
    reload: reloadTabRx,
  } = useTabRxEntries({
    admissionId,
  });
  const tabRxByForm = useMemo(() => {
    const grouped = {};
    tabRxEntries.forEach((entry) => {
      (grouped[entry.formKey] = grouped[entry.formKey] || []).push(entry);
    });
    return grouped;
  }, [tabRxEntries]);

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

  // Broadcast the current patient to the Doctor Agent (root-mounted panel reads this).
  useEffect(() => {
    if (patientDetails && admissionId) setAgentPatient(patientDetails);
    return () => clearAgentPatient();
  }, [patientDetails, admissionId]);

  const handleAddAssessmentClick = (isEmpty = false) => {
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
  };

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

  // A double tap (common with a stylus) must not push the editor or review page
  // twice, or Back lands on a duplicate.
  const lastTabRxNavRef = useRef(0);
  const claimTabRxNav = useCallback(() => {
    const now = Date.now();
    if (now - lastTabRxNavRef.current < 800) return false;
    lastTabRxNavRef.current = now;
    return true;
  }, []);

  // editConfirmed: the doctor already accepted "Edit the written version?" for a
  // digitized entry, so the editor does not warn again on save.
  const openTabRxEditor = (formKey, entry = null, { editConfirmed = false } = {}) => {
    if (!claimTabRxNav()) return;
    navigate(TAB_RX_EDITOR_ROUTE, {
      state: {
        patient_data,
        patientDetails,
        fromTab,
        formKey,
        entryId: entry?.id || null,
        editConfirmed,
      },
    });
  };

  // Review page: handwriting on the left, structured form on the right. With
  // redigitize it digitizes first; saving there is what shows in the Digital tab.
  const openTabRxReview = (entry, { redigitize = false } = {}) => {
    if (!claimTabRxNav()) return;
    navigate(TAB_RX_REVIEW_ROUTE, {
      state: { patient_data, patientDetails, fromTab, formKey: entry.formKey, entryId: entry.id, redigitize },
    });
  };

  useEffect(() => {
    if (patientId) {
      getAllPatientDocs(patientId, admissionId, "medical_records");
    }
  }, [patientId]);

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
  // Set active menu item based on activeTab parameter
  useEffect(() => {
    if (activeTab) {
      setActiveMenuItem(activeTab);
    }
  }, [activeTab]);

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

      // Gynec History
      dispatch(setGynecHistoryData(data?.basicInfo?.gyneacHistory || []));

      // Obstetric History
      dispatch(addObstetricDetails(data?.basicInfo?.obstetricHistory || []));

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

    if (!patientId || !admissionId) return;

    if (activeMenuItem === "assessment") {
      dispatch(getAssessmentsData({ patientId, admissionId }))
        .then((res) => {
          // "No assessment yet" comes back as a 404; anything else is a real failure.
          const failed =
            getAssessmentsData.rejected.match(res) &&
            !/\b404\b/.test(res?.error?.message || "");
          setAssessmentLoadFailed(failed);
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
          addDischargeDataToStore(res.payload, dispatch);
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
  }, [activeMenuItem, admissionId, patientId, dispatch, assessmentReloadKey]);

  const typeRxStartHandlers = {
    assessment: () => handleAddAssessmentClick(!hasTypedAssessment),
    otNotes: handleAddOtNotesClick,
    consultantNotes: handleAddConsultantNotesClick,
    progress: handleProgressNotesClick,
    crossReferral: handleAddCrossReferralClick,
    dischargeSummary: handleDischargeSummaryClick,
  };

  // Entry point for every "Add" on the Tab Rx enabled forms. TabRx is the default;
  // Type Rx continues into the existing point-and-click form unchanged.
  const startEntry = (formKey, mode = ENTRY_MODES.TAB_RX) => {
    if (formKey === "assessment") {
      // One assessment per admission, in either mode. Until the written forms are
      // read (or when they could not be), an existing written assessment is unknown.
      if (!tabRxByForm.assessment?.length && (!tabRxLoaded || tabRxError)) {
        tabRxToast.error(
          "Could not check for an existing assessment. Try again in a moment."
        );
        return;
      }
      if (assessmentLoadFailed && !hasTypedAssessment) {
        tabRxToast.error(
          "Could not check for an existing assessment. Try again in a moment."
        );
        return;
      }
      if (tabRxByForm.assessment?.length) {
        if (activeMenuItem !== "assessment") onHandleSelect("assessment");
        tabRxToast.info(
          "This admission already has an assessment. Open it to make changes."
        );
        return;
      }
      if (hasTypedAssessment) {
        handleAddAssessmentClick(false);
        return;
      }
    }
    if (formKey === "dischargeSummary" && mode !== ENTRY_MODES.TYPE_RX) {
      // One written summary per admission: Write continues it (the editor reopens
      // the saved one and offers any unsaved draft).
      if (!tabRxByForm.dischargeSummary?.length && (!tabRxLoaded || tabRxError)) {
        tabRxToast.error("Could not check for an existing written summary. Try again in a moment.");
        return;
      }
      openTabRxEditor("dischargeSummary", tabRxByForm.dischargeSummary?.[0] || null);
      return;
    }
    if (mode === ENTRY_MODES.TYPE_RX) {
      typeRxStartHandlers[formKey]?.();
      return;
    }
    openTabRxEditor(formKey);
  };

  // Write Form is the default "Add" for every form that supports it.
  const handleEmptyCtaClick = {
    assessment: () => startEntry("assessment"),
    otNotes: () => startEntry("otNotes"),
    consultantNotes: () => startEntry("consultantNotes"),
    progress: () => startEntry("progress"),
    records: handleMedicalRecordsClick,
    crossReferral: () => startEntry("crossReferral"),
    dischargeSummary: () => startEntry("dischargeSummary"),
    billing: handleBillingClick,
    certificate: handleCertificateCreateClick,
  };

  const patientDetailsMenu = () => {
    return IPD.PATIENT_DETAILS_MENU.filter(
      (item) => item.id !== "certificate" || isIpdCertificateEnabled
    ).map((item) => {
      return {
        ...item,
        ctaClick: handleEmptyCtaClick?.[item.id],
        isActive: item.id === activeTab,
        showAddOption: !isOnlyViewMode,
      };
    });
  };

  const hasTypedAssessment =
    (!!assessmentsData || hasAnyAssessmentData) &&
    Object.keys(assessmentsData || {})?.length > 0;

  const hasTypedData = {
    assessment: hasTypedAssessment,
    // Never an empty state: the summary document (tracker + PDF preview, built
    // from the stay or the saved summary) is always the default view.
    dischargeSummary: true,
    progress: !!progressNotes?.length,
    consultantNotes: !!consultantNotes?.length,
    otNotes: Array.isArray(otNotesData) && otNotesData.length > 0,
    crossReferral: !!crossReferralData?.length,
  };

  const isDataPresent = useMemo(() => {
    // Tab Rx forms always render their own content (entries or the dual-mode
    // empty state) once both sources have loaded.
    if (isTabRxForm(activeMenuItem)) {
      return (
        hasTypedData[activeMenuItem] ||
        !!tabRxByForm[activeMenuItem]?.length ||
        (!isLoading && tabRxLoaded)
      );
    }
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
    tabRxByForm,
    tabRxLoaded,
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
    } else {
      navigate(`/ipd/inPatients`, {});
    }
  };
  const handleCustomizeClick = () => {
    if (activeMenuItem === "dischargeSummary") {
      navigate("/ipd/discharge-summary/configure-print-settings", {
        state: {
          patientDetails,
          moduleType: "dischargeSummary",
          data: actualDischargeSummaryData,
        },
      });
    } else if (activeMenuItem === "consultantNotes") {
      navigate("/ipd/consultant-notes/configure-print-settings", {
        state: {
          patientDetails,
          moduleType: "consultationNotes",
          data: consultantNotes,
        },
      });
    } else if (activeMenuItem === "progress") {
      navigate("/ipd/progress-notes/configure-print-settings", {
        state: {
          patientDetails,
          moduleType: "progressNotes",
          data: {
            patientInformation: getPatientInformation(patientDetails),
            progressNotes: progressNotes,
          },
        },
      });
    } else if (activeMenuItem === "crossReferral") {
      navigate("/ipd/cross-referral/configure-print-settings", {
        state: {
          patientDetails,
          moduleType: "crossReferral",
          data: crossReferralData,
        },
      });
    } else if (activeMenuItem === "otNotes") {
      navigate("/ipd/ot-notes/configure-print-settings", {
        state: {
          patientDetails,
          moduleType: "otNotes",
          data: otNotesData,
        },
      });
    } else if (activeMenuItem === "assessment") {
      navigate("/ipd/admission-assessment/configure-print-settings", {
        state: {
          patientDetails,
          moduleType: "assessments",
          data: assessmentsData,
        },
      });
    }
  };
  // console.log("INTEL ==> patientDetails", patientDetails);
  // console.log('INTEL ==> TRANSFORMED PATIENT DETAILS', transformAdmissionToPatient(patientDetails))
  const onHandleSelect = (id) => {
    if (activeMenuItem === id) {
      return;
    }
    setActiveMenuItem(id);
    // Back on the remembered Discharge view (Smart by default).
    setDischargeViewState(readView(dischargeViewKey, Object.values(DISCHARGE_VIEWS)) || DISCHARGE_VIEWS.SMART);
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

  const handleCrossReferralPrintPreview = () => {
    navigate("/ipd/cross-referral/preview", {
      state: {
        patientDetails,
      },
    });
  };

  const handleAssessmentPrintPreview = () => {
    navigate("/ipd/admission-assessment/preview", {
      state: {
        patientDetails,
      },
    });
  };

  const handleOTNotesPrintPreview = () => {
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
    navigate("/ipd/ot-notes/preview", {
      state: {
        patientDetails,
        fromTab,
        otNotesData: previewData,
        filterRange: otNotesFilterRange,
      },
    });
  };

  const handleConsultantNotesPrintPreview = () => {
    navigate("/ipd/consultant-notes/preview", {
      state: {
        patientDetails,
      },
    });
  };

  const getProgressNotesDataForOutput = () => {
    const baseData = Array.isArray(progressNotes) ? progressNotes : [];
    const filteredData = Array.isArray(filteredProgressNotes)
      ? filteredProgressNotes
      : [];
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;
    return hasActiveFilter ? filteredData : baseData;
  };

  const hasActiveOtNotesFilter =
    otNotesFilterRange?.startDate && otNotesFilterRange?.endDate;

  const getOtNotesDataForOutput = () => {
    if (hasActiveOtNotesFilter) {
      return Array.isArray(filteredOtNotesData) ? filteredOtNotesData : [];
    }
    return otNotesData;
  };

  const handleProgressNotesPrintPreview = () => {
    const previewData = getProgressNotesDataForOutput();
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;

    if (hasActiveFilter && previewData.length === 0) {
      message.warning(
        "No progress notes found for the selected date range to preview."
      );
      return;
    }

    navigate("/ipd/progress-notes/preview", {
      state: {
        patientDetails,
        fromTab,
        progressNotesData: previewData,
        filterRange: currentFilterRange,
      },
    });
  };

  const handleProgressNotesPrint = async () => {
    const notesToPrint = getProgressNotesDataForOutput();
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;

    if (hasActiveFilter && notesToPrint.length === 0) {
      message.warning(
        "No progress notes found for the selected date range to print."
      );
      return;
    }

    try {
      await printModule(
        "progressNotes",
        printSettings,
        patientDetails,
        notesToPrint
      );
    } catch (error) {
      console.error("Error printing progress notes:", error);
    }
  };

  const handleProgressNotesDownload = async () => {
    const notesToDownload = getProgressNotesDataForOutput();
    const hasActiveFilter =
      currentFilterRange?.startDate && currentFilterRange?.endDate;

    if (hasActiveFilter && notesToDownload.length === 0) {
      message.warning(
        "No progress notes found for the selected date range to download."
      );
      return;
    }

    try {
      await downloadModule(
        "progressNotes",
        printSettings,
        patientDetails,
        notesToDownload
      );
    } catch (error) {
      console.error("Error downloading progress notes:", error);
    }
  };

  // Assessment: print & download
  const handleAssessmentPrint = async () => {
    try {
      await printModule(
        "assessments",
        printSettings,
        patientDetails,
        assessmentsData,
        frequencyList,
        timingList
      );
    } catch (error) {
      console.error("Error printing assessment:", error);
    }
  };

  const handleAssessmentDownload = async () => {
    try {
      await downloadModule(
        "assessments",
        printSettings,
        patientDetails,
        assessmentsData,
        frequencyList,
        timingList
      );
    } catch (error) {
      console.error("Error downloading assessment:", error);
    }
  };

  // Consultant Notes: print & download
  const handleConsultantNotesPrint = async () => {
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
      await printModule(
        "consultationNotes",
        printSettings,
        patientDetails,
        notes,
        frequencyList,
        timingList
      );
    } catch (error) {
      console.error("Error printing consultant notes:", error);
    }
  };

  const handleConsultantNotesDownload = async () => {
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
      await downloadModule(
        "consultationNotes",
        printSettings,
        patientDetails,
        notes,
        frequencyList,
        timingList
      );
    } catch (error) {
      console.error("Error downloading consultant notes:", error);
    }
  };

  // OT Notes: print & download
  const handleOTNotesPrint = async () => {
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
    try {
      await printModule(
        "otNotes",
        printSettings,
        patientDetails,
        otNotesToPrint
      );
    } catch (error) {
      console.error("Error printing OT notes:", error);
    }
  };

  const handleOTNotesDownload = async () => {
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
    try {
      await downloadModule(
        "otNotes",
        printSettings,
        patientDetails,
        otNotesToDownload
      );
    } catch (error) {
      console.error("Error downloading OT notes:", error);
    }
  };

  // Cross Referral: print & download
  const handleCrossReferralPrint = async () => {
    try {
      await printModule(
        "crossReferral",
        printSettings,
        patientDetails,
        crossReferralData
      );
    } catch (error) {
      console.error("Error printing cross referral:", error);
    }
  };

  const handleCrossReferralDownload = async () => {
    try {
      await downloadModule(
        "crossReferral",
        printSettings,
        patientDetails,
        crossReferralData
      );
    } catch (error) {
      console.error("Error downloading cross referral:", error);
    }
  };

  const tabRxMenuItem = (formKey) =>
    IPD.PATIENT_DETAILS_MENU.find((item) => item.id === formKey);

  const renderTabRxEmptyState = (formKey) => {
    const menuItem = tabRxMenuItem(formKey);
    return (
      <TabRxEmptyState
        title={menuItem?.name || TAB_RX_FORMS[formKey]?.title}
        // In view-only mode nothing can be added, so no "Add ..." prompt.
        description={isOnlyViewMode ? null : menuItem?.emptyStateText}
        buttonLabel={`Write ${entryNounFor(formKey)}`}
        noun={entryNounFor(formKey)}
        readOnly={isOnlyViewMode}
        onSelect={(mode) => startEntry(formKey, mode)}
      />
    );
  };

  const tabRxCardProps = {
    patientDetails,
    fillViewport: true,
    canEdit: !isOnlyViewMode,
    canDelete: !isOnlyViewMode,
    // Only the author can edit or delete an entry; others can view, print and digitize.
    currentUserId: user_id,
    onEdit: (entry, opts) => openTabRxEditor(entry.formKey, entry, opts),
    // Entries without stored page images (e.g. saved before pages were kept) open the
    // handwriting first; "Digitize & Save" there regenerates the pages and digitizes.
    onDigitize: isOnlyViewMode
      ? null
      : (entry) =>
          (entry.pageImages || []).some(Boolean)
            ? openTabRxReview(entry, { redigitize: true })
            : openTabRxEditor(entry.formKey, entry),
    onEditDigital: isOnlyViewMode ? null : (entry) => openTabRxReview(entry),
    // Repeat into a NEW entry of the same form, by the current doctor (allowed on
    // another doctor's entry and past the progress-note edit window). Written:
    // the editor with the ink and letterhead copied; Digital (digitized): the review
    // page with the pages and reviewed values copied. Nothing is stored until Save.
    onRepeat: isOnlyViewMode
      ? null
      : (entry, { withDigital = false } = {}) => {
          if (!claimTabRxNav()) return;
          navigate(withDigital ? TAB_RX_REVIEW_ROUTE : TAB_RX_EDITOR_ROUTE, {
            state: {
              patient_data,
              patientDetails,
              fromTab,
              formKey: entry.formKey,
              entryId: null,
              repeatFromId: entry.id,
            },
          });
        },
  };

  // A written entry saved from the review page, in the shape the typed print /
  // preview modules read (the same mapping the Digital tab renders).
  const toTypedOutputItem = (entry) => {
    const { __reviewed, __values, ...data } = entry.digitization?.data || {};
    if (Array.isArray(data.customModules)) {
      data.customModules = data.customModules.filter((m) => Array.isArray(m?.content));
    }
    const base = {
      _id: entry.id,
      createdByName: entry.createdBy?.name || "",
      createdByRole: entry.createdBy?.role || "",
      createdAt: entry.entryDate || entry.createdAt,
      updates: [],
    };
    const nested = (key) =>
      data[key] && typeof data[key] === "object" ? data[key] : data;
    switch (entry.formKey) {
      case "progress":
        return {
          ...base,
          progressNotes: {
            ...data,
            date: entry.entryDate,
            time: entry.entryDate,
            period: entry.timePeriod,
            createdAt: entry.createdAt,
          },
        };
      case "consultantNotes":
        return { ...base, consultationNotes: data };
      case "otNotes":
        return { ...base, otNotes: nested("otNotes") };
      case "crossReferral":
        return { ...base, crossReferral: nested("crossReferral") };
      default:
        return null;
    }
  };

  const hasRange = (range) => !!(range?.startDate && range?.endDate);

  // Typed notes each form's timeline currently shows (date filter applied).
  const typedNotesForOutput = (formKey) => {
    const range = timelineRanges[formKey];
    if (formKey === "progress") return getProgressNotesDataForOutput();
    if (formKey === "otNotes") {
      const data = getOtNotesDataForOutput();
      return Array.isArray(data) ? data : [];
    }
    if (formKey === "consultantNotes") {
      const { filteredConsultantNotes } = consultantNotesState;
      const data = hasRange(range) ? filteredConsultantNotes : consultantNotes;
      return Array.isArray(data) ? data : [];
    }
    if (formKey === "crossReferral") {
      const data = Array.isArray(crossReferralData) ? crossReferralData : [];
      if (!hasRange(range)) return data;
      // Same rule as the Cross Referral timeline filter (referral date).
      return data.filter((item) => {
        const d = item?.crossReferral?.referralInformation?.referralDate;
        if (!d) return false;
        const day = dayjs(d, ["DD MMM YYYY", "DD-MM-YYYY"]);
        if (!day.isValid()) return false;
        const key = day.format("YYYY-MM-DD");
        return key >= range.startDate && key <= range.endDate;
      });
    }
    return [];
  };

  const typedSortTime = (formKey, item) => {
    const src =
      formKey === "progress"
        ? item?.progressNotes?.time || item?.progressNotes?.date || item?.createdAt
        : item?.createdAt || item?.updatedAt;
    const t = src ? new Date(src).getTime() : 0;
    return Number.isNaN(t) ? 0 : t;
  };

  const OUTPUT_MODULE = {
    progress: "progressNotes",
    consultantNotes: "consultationNotes",
    otNotes: "otNotes",
    crossReferral: "crossReferral",
  };

  // Page-level Print Preview / Print / Download on timeline forms: when the form has
  // written entries, ask which version to output. Both follow the timeline's date
  // filter. "Written" = the handwritten pages (oldest first); "Digital" = typed notes
  // plus written notes saved from the review page, newest first like the timeline.
  const printActionsFor = (formKey, { preview, print, download }) => {
    const all = tabRxByForm[formKey] || [];
    const hasPages = (e) => (e.pageImages || []).some(Boolean);
    if (!all.some(hasPages)) {
      return { onPrintPreview: preview, onPrint: print, onDownload: download };
    }
    const range = timelineRanges[formKey];
    const filtered = hasRange(range);
    const inRange = mapTabRxTimelineItems(all, range).map((item) => item.tabRxEntry);
    const noun = (TAB_RX_FORMS[formKey]?.title || "notes").toLowerCase();

    const runWritten = (writtenFn) => {
      const written = inRange.filter(hasPages);
      if (!written.length) {
        tabRxToast.info(
          filtered
            ? `No written ${noun} found for the selected date range.`
            : "There are no handwritten pages to output."
        );
        return undefined;
      }
      return writtenFn(written, { formKey, patientDetails })
        .then((ok) => !ok && tabRxToast.info("There are no handwritten pages to output."))
        .catch(() => tabRxToast.error("Could not create the PDF. Try again."));
    };

    const runDigital = (action, typedFn) => {
      const digitized = inRange
        .filter((e) => isReviewedData(e.digitization?.data))
        .map(toTypedOutputItem)
        .filter(Boolean);
      const typed = typedNotesForOutput(formKey);
      // Written notes not digitized yet have no digital version: say they are left out.
      const leftOut = inRange.filter(
        (e) => hasPages(e) && !isReviewedData(e.digitization?.data)
      ).length;
      if (leftOut && (digitized.length || typed.length)) {
        tabRxToast.info(
          `${leftOut} written ${leftOut === 1 ? "note is" : "notes are"} not digitized yet and ${
            leftOut === 1 ? "was" : "were"
          } left out.`
        );
      }
      if (!digitized.length && !typed.length) {
        tabRxToast.info(
          filtered
            ? `No digital ${noun} found for the selected date range.`
            : "No digital notes yet. Digitize a written note first."
        );
        return undefined;
      }
      // Nothing written has been digitized: the existing typed output, unchanged.
      if (!digitized.length) return typedFn?.();
      const items = [...typed, ...digitized].sort(
        (a, b) => typedSortTime(formKey, b) - typedSortTime(formKey, a)
      );
      if (action === "preview" && formKey === "progress") {
        navigate("/ipd/progress-notes/preview", {
          state: { patientDetails, fromTab, progressNotesData: items, filterRange: currentFilterRange },
        });
        return undefined;
      }
      if (action === "preview" && formKey === "otNotes") {
        navigate("/ipd/ot-notes/preview", {
          state: { patientDetails, fromTab, otNotesData: items, filterRange: otNotesFilterRange },
        });
        return undefined;
      }
      // Consultant Notes and Cross Referral previews read the typed notes only, so
      // with digitized notes included the browser print preview is used instead.
      const output = action === "download" ? downloadModule : printModule;
      return output(
        OUTPUT_MODULE[formKey],
        printSettings,
        patientDetails,
        items,
        frequencyList,
        timingList
      ).catch(() => tabRxToast.error("Could not create the PDF. Try again."));
    };

    const run = (action, writtenFn, typedFn) => (choice) =>
      choice === "written" ? runWritten(writtenFn) : runDigital(action, typedFn);

    return {
      printChoices: [
        { key: "written", label: "Written", hint: "Handwritten pages, as written", icon: "essential:e-pen" },
        { key: "digital", label: "Digital", hint: "Typed and digitized entries only", icon: "ai:ai-document" },
      ],
      onPrintPreview: run("preview", previewTabRxEntries, preview),
      onPrint: run("print", printTabRxEntries, print),
      onDownload: run("download", downloadTabRxEntries, download),
    };
  };

  const retryAssessmentLoad = () => {
    setAssessmentLoadFailed(false);
    setIsLoading(true);
    setAssessmentReloadKey((k) => k + 1);
  };

  const renderAssessmentLoadError = () => (
    <div className="tabrx-empty">
      <TesseractThemeProvider colorScheme="light">
        <TPEmpty
          icon={<TPLibraryIcon name="danger" variant="linear" size={32} />}
          title="Could not load the admission assessment"
          description="Check your connection and try again."
          action={
            <TPButton
              variant="outline"
              theme="primary"
              leftIcon={<TPLibraryIcon name="refresh" variant="linear" size={18} />}
              onClick={retryAssessmentLoad}
            >
              Try again
            </TPButton>
          }
        />
      </TesseractThemeProvider>
    </div>
  );

  // The written forms could not be read (blocked or failing browser storage): an
  // error with Retry instead of the empty state, which would invite a duplicate.
  const renderTabRxLoadError = (formKey) => (
    <div className="tabrx-empty">
      <TesseractThemeProvider colorScheme="light">
        <TPEmpty
          icon={<TPLibraryIcon name="danger" variant="linear" size={32} />}
          title={`Could not load the written ${(
            TAB_RX_FORMS[formKey]?.title || "forms"
          ).toLowerCase()}`}
          description="Check that this browser allows site storage, then try again."
          action={
            <TPButton
              variant="outline"
              theme="primary"
              leftIcon={<TPLibraryIcon name="refresh" variant="linear" size={18} />}
              onClick={reloadTabRx}
            >
              Try again
            </TPButton>
          }
        />
      </TesseractThemeProvider>
    </div>
  );

  const renderContent = (activeItem) => {
    const formHasTypedData = hasTypedData[activeItem?.id];
    const formTabRx = tabRxByForm[activeItem?.id] || [];
    if (activeItem?.id === "assessment") {
      // Wait for the typed assessment too: the card picks its starting tab
      // (Written / Digital) once, from what is there when it mounts.
      if (isLoading) return renderLoader();
      if (assessmentLoadFailed && !formHasTypedData && !formTabRx.length) {
        return renderAssessmentLoadError();
      }
    }
    if (
      isTabRxForm(activeItem?.id) &&
      !formHasTypedData &&
      !formTabRx.length
    ) {
      if (tabRxError) return renderTabRxLoadError(activeItem.id);
      return renderTabRxEmptyState(activeItem.id);
    }

    switch (activeItem?.id) {
      case "assessment": {
        // One assessment per admission, written once in either mode. A TabRx
        // assessment previews as Written | Digital; a typed one as the form.
        const typedAssessment = hasTypedAssessment ? (
          <div className="ipd-adm-assess-container-readable">
            <AssessmentsForm isEditable={isEditable} />
          </div>
        ) : null;
        return (
          <div className="ipd-assessment-tabrx">
            {formTabRx.length > 0 ? (
              <TabRxEntryCard
                entry={formTabRx[0]}
                {...tabRxCardProps}
                // Single entry per admission: no Repeat.
                onRepeat={null}
                showTitle={false}
                fillPage
                floatingToolbar
                fallbackActions={{
                  onEdit: isOnlyViewMode ? null : () => handleAddAssessmentClick(false),
                  onPrintPreview: handleAssessmentPrintPreview,
                  onPrint: handleAssessmentPrint,
                  onSettings: handleCustomizeClick,
                  onDownload: handleAssessmentDownload,
                }}
                digitalFallback={typedAssessment}
                digitalFallbackAuthor={
                  hasTypedAssessment
                    ? {
                        name: assessmentsFilledByData?.createdByName,
                        role: assessmentsFilledByData?.createdByRole,
                        at: assessmentsData?.date,
                      }
                    : null
                }
              />
            ) : (
              typedAssessment
            )}
            {hasTypedAssessment && !formTabRx.length && (
              <div className="ipd-toolbar-edit-custom-print-download">
                <ToolbarActions
                  // Typed assessment: a quiet "Typed" tag where a written one shows
                  // the Written | Digital switch.
                  leading={<TypedTag floating />}
                  showEditForm={!isOnlyViewMode}
                  onEdit={() => handleAddAssessmentClick(false)}
                  onPrintPreview={handleAssessmentPrintPreview}
                  onPrint={handleAssessmentPrint}
                  onSettings={handleCustomizeClick}
                  onDownload={handleAssessmentDownload}
                />
              </div>
            )}
          </div>
        );
      }
      case "progress":
        return (
          <div className="ipd-progress-notes-view-container">
            <ProgressNotesView
              progressNotes={progressNotes}
              filteredProgressNotes={filteredProgressNotes}
              patientDetails={patientDetails}
              fromTab={fromTab}
              tabRxEntries={formTabRx}
              tabRxCardProps={tabRxCardProps}
              onFilterRangeChange={rangeSetters.progress}
            />
            <div className="ipd-toolbar-edit-custom-print-download">
              <ToolbarActions
                showEditForm={false}
                // onEdit={handleAddAssessmentClick}
                {...printActionsFor("progress", {
                  preview: handleProgressNotesPrintPreview,
                  print: handleProgressNotesPrint,
                  download: handleProgressNotesDownload,
                })}
                onSettings={handleCustomizeClick}
              />
            </div>
          </div>
        );
      case "consultantNotes":
        return (
          <div className="ipd-adm-assess-container-readable">
            <ConsultantNotesTimeline
              tabRxEntries={formTabRx}
              tabRxCardProps={tabRxCardProps}
              onFilterRangeChange={rangeSetters.consultantNotes}
            />
            <div className="ipd-toolbar-edit-custom-print-download">
              <ToolbarActions
                showEditForm={false}
                {...printActionsFor("consultantNotes", {
                  preview: handleConsultantNotesPrintPreview,
                  print: handleConsultantNotesPrint,
                  download: handleConsultantNotesDownload,
                })}
                onSettings={handleCustomizeClick}
              />
            </div>
          </div>
        );
      case "labResults":
        return (
          <div className="ipd-adm-assess-container-readable">
            <LabResults />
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
            <OtNotesTimeline
              tabRxEntries={formTabRx}
              tabRxCardProps={tabRxCardProps}
              onFilterRangeChange={rangeSetters.otNotes}
            />
            <div className="ipd-toolbar-edit-custom-print-download no-edit">
              <ToolbarActions
                showEditForm={false}
                onEdit={handleAddOtNotesClick}
                {...printActionsFor("otNotes", {
                  preview: handleOTNotesPrintPreview,
                  print: handleOTNotesPrint,
                  download: handleOTNotesDownload,
                })}
                onSettings={handleCustomizeClick}
              />
            </div>
          </div>
        );
      case "crossReferral":
        return (
          <div className="ipd-adm-assess-container-readable">
            <CrossReferralTimeline
              tabRxEntries={formTabRx}
              tabRxCardProps={tabRxCardProps}
              onFilterRangeChange={rangeSetters.crossReferral}
            />
            <div className="ipd-toolbar-edit-custom-print-download no-edit">
              <ToolbarActions
                showEditForm={false}
                onEdit={handleAddCrossReferralClick}
                {...printActionsFor("crossReferral", {
                  preview: handleCrossReferralPrintPreview,
                  print: handleCrossReferralPrint,
                  download: handleCrossReferralDownload,
                })}
                onSettings={handleCustomizeClick}
              />
            </div>
          </div>
        );
      case "dischargeSummary":
        if (dischargeView === DISCHARGE_VIEWS.WRITTEN) {
          return (
            <div className="ipd-assessment-tabrx">
              <DischargeWrittenView
                admissionId={admissionId}
                entry={formTabRx[0] || null}
                patientDetails={patientDetails}
                currentUserId={user_id}
                readOnly={isOnlyViewMode}
                onWrite={() => startEntry("dischargeSummary", ENTRY_MODES.TAB_RX)}
                onEditWritten={(entry, opts) => openTabRxEditor("dischargeSummary", entry, opts)}
                onDigitize={(entry) => openTabRxReview(entry, { redigitize: true })}
                onEditDigitized={(entry) => openTabRxReview(entry)}
                // Only the patient's identity comes from the stay; nothing else mixes.
                patientInformation={
                  Array.isArray(actualDischargeSummaryData)
                    ? null
                    : actualDischargeSummaryData?.patientInformation
                }
              />
            </div>
          );
        }
        const isAdmittingDoctor = patientDetails?.doctorId === user_id;
        // const showOnlyEditForm = !isAdmittingDoctor && !patientDetails?.isDischarged;
        const showOnlyEditForm = false;
        return (
          <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
            <DischargeSummaryReadonly ref={dischargeSummaryReadonlyRef} />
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
                  showOnlyEditForm={showOnlyEditForm}
                  showEditForm={!isOnlyViewMode}
                  onEdit={handleDischargeSummaryClick}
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
              patientDetails={patientDetails}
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

  const canShowAddCTA = useMemo(() => {
    if (isOnlyViewMode) return false;
    if (isTabRxForm(activeMenuItem)) return false;
    const menuItem = IPD.PATIENT_DETAILS_MENU.find(
      (item) => item.id === activeMenuItem
    );
    if (!menuItem?.showAddCTA || !isDataPresent) return false;
    if (activeMenuItem === "certificate") {
      return (patientCertificateList?.length ?? 0) > 0;
    }
    return true;
  }, [activeMenuItem, isDataPresent, isOnlyViewMode, patientCertificateList]);

  const contentHeaderActions = () => {
    // Discharge Summary: the Smart Summary | Written Summary switch, right after the
    // title (DischargeSummaryActions.scss); actions follow it in the toolbar.
    if (activeMenuItem === "dischargeSummary") {
      return <DischargeViewSwitch value={dischargeView} onChange={setDischargeView} />;
    }
    if (isTabRxForm(activeMenuItem)) {
      const hasAny =
        hasTypedData[activeMenuItem] || !!tabRxByForm[activeMenuItem]?.length;
      if (isOnlyViewMode || !hasAny) return null;
      // An existing assessment is edited from its own card (edit icon on the
      // Written / Digital tab, or the typed form's Edit Form toolbar), not the header.
      if (activeMenuItem === "assessment") return null;
      return (
        <EntryModeButton
          label={`Write ${entryNounFor(activeMenuItem)}`}
          noun={entryNounFor(activeMenuItem)}
          onSelect={(mode) => startEntry(activeMenuItem, mode)}
        />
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
    return null;
  };

  if (!patientDetails || !admissionId) {
    return null;
  }

  return (
    <div>
      <Suspense
        fallback={
          <>
            <FullPageLoader />
          </>
        }
      >
        <AnimatePresence mode="wait">
          {open && !!patientData && (
            <PatientDetailsLayout
              key="patient-details"
              items={patientDetailsMenu()}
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
                  : isLoading ||
                    (isTabRxForm(activeMenuItem) && !tabRxLoaded)
                  ? renderLoader
                  : null
              }
              showAddCTA={canShowAddCTA}
              contentHeaderActions={contentHeaderActions}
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
      </Suspense>
    </div>
  );
};

export default IPDPatientDetails;
