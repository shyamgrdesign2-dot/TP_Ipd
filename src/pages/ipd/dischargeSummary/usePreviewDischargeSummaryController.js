/**
 * usePreviewDischargeSummaryController: behaviour of the Discharge Summary print preview page
 * (route /ipd/discharge-summary/preview and the shared preview route), shared by the legacy view
 * (PreviewDischargeSummary.jsx) and the v2 view
 * (v2/discharge/preview/PreviewDischargeSummaryV2.jsx).
 * Moved VERBATIM from PreviewDischargeSummary.jsx lines 41-50 (module helpers) and 53-526
 * (component body up to handleBackToSummary) at git HEAD 69d3d75dc: same statement order, hook
 * order and dependency arrays. Covers the shared-route admission lookup, the summary fetch, the
 * PDF build (PDFGenerator body unchanged), the v0.6 print gate, print, download, Configure
 * Print Setting navigation and back.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { pdf } from "@react-pdf/renderer";
import { useFeatureIsOn } from "@growthbook/growthbook-react";

import { PDFGenerator } from "../../../components/PDFGenerator";
import {
  handleDownloadDischargeSummary,
  printDischargeSummary,
} from "./utils/helper";

import { useDispatch, useSelector } from "react-redux";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { getDischargeSummaryData } from "../../../redux/ipd/dischargeSummarySlice";
import { isReceptionistDashboard } from "../../../utils/receptionistDashboard";
import { addDischargeDataToStore } from "../../../utils/dischargeDataMapper";
import usePrintPreviewSetup from "../../../hooks/usePrintPreviewSetup";
import { useResolvedPatientInfo } from "../../../hooks/useTpmlReferenceId";
import {
  GB_IPD_DYNAMIC_DISCHARGE_HEADING,
  PERSISTANT_STORAGE_KEY_GENX_TOKEN,
} from "../../../utils/constants";
import {
  getSasExpiryInfo,
  sanitizePrintSettingsForPdf,
} from "../../../utils/printSettings";
import useResolvedAssetUrl from "../../../hooks/useResolvedAssetUrl";
import IpdService from "../../../api/services/IpdService";
import usePermission, { usePermissionsState } from "../../../hooks/usePermission";
import { IPD_PRIVILEGES } from "../../../utils/genxPrivileges";

const toBooleanParam = (value, fallback) => {
  if (value === null || value === undefined || value === "") return fallback;
  if (value === true || value === false) return value;
  return String(value).toLowerCase() === "true";
};

const persistGenrxToken = (token) => {
  if (!token) return;
  localStorage.setItem(PERSISTANT_STORAGE_KEY_GENX_TOKEN, JSON.stringify(token));
};

export default function usePreviewDischargeSummaryController() {
  const isIpdDynamicDischargeHeadingEnabled = useFeatureIsOn(
    GB_IPD_DYNAMIC_DISCHARGE_HEADING
  );
  const navigate = useNavigate();
  const divRef = useRef(null);
  const isMountedRef = useRef(false);
  const pdfJobRef = useRef(0);
  const pdfUrlRef = useRef(null);
  const [divWidth, setDivWidth] = useState(0);
  const [numPages, setNumPages] = useState();
  const [printBlob, setPrintBlob] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [fetchedPatientDetails, setFetchedPatientDetails] = useState(null);
  const [patientDetailsLoading, setPatientDetailsLoading] = useState(false);
  const [patientDetailsError, setPatientDetailsError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [loadedSummaryKey, setLoadedSummaryKey] = useState("");
  const { state } = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const {
    patientDetails: statePatientDetails,
    fromTab,
    versionPreview,
  } = state || {};
  // Historical-version preview: an older discharge-summary version is passed in directly
  // (from the version dropdown). We render it read-only — preset data (no re-fetch), forced
  // DRAFT watermark, and no print/download.
  const versionPreviewData = versionPreview?.data || null;
  const isVersionPreview = !!versionPreviewData;
  const forceDraftWatermark = !!versionPreview?.forceDraftWatermark;
  // Contract #30 — an APPROVED historical edition is printable; other editions are view-only.
  const versionAllowPrint = isVersionPreview && !!versionPreview?.allowPrint;
  const patientIdParam = params.patientId || searchParams.get("patientId");
  const admissionIdParam =
    params.admissionId || searchParams.get("admissionId");
  const genrxTokenParam = searchParams.get("genrxToken");
  const isSharedPreviewRoute = Boolean(patientIdParam);
  const patientDetails = statePatientDetails || fetchedPatientDetails;
  const currentSummaryKey =
    patientDetails?.details?.id && patientDetails?.admissionId
      ? `${patientDetails.details.id}:${patientDetails.admissionId}`
      : "";
  const dispatch = useDispatch();
  const { printSettings } = useSelector((state) => state.printSettings);
  const { actualDischargeSummaryData: dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  // For a version preview the summary comes from navigation state, not the store.
  const effectiveDischargeData = isVersionPreview
    ? versionPreviewData
    : dischargeSummaryData;
  // v0.6 §5 print gate — same rule as patientDetails' toolbar (`DS_PRINT && (!genxRbac ||
  // printEnabled)`): this preview route was reachable with a DRAFT summary, and its Print/Download
  // buttons were gated only on the PDF blob existing — an ungated print surface (#30). Non-MAHE
  // hospitals (rbac off) keep unconditional print exactly as today.
  const { rbacEnabled: genxRbacEnabled } = usePermissionsState();
  const canPrintDischargeSummary = usePermission(IPD_PRIVILEGES.DS_PRINT);
  const dsPrintAllowed =
    canPrintDischargeSummary &&
    (!genxRbacEnabled ||
      !!(dischargeSummaryData?.printEnabled ?? dischargeSummaryData?.workflow?.printEnabled));
  // Historical-version preview: an APPROVED edition is printable on the DS_PRINT permission alone
  // (contract #30 — printable once approved); other editions have no print surface.
  const effectivePrintAllowed = isVersionPreview
    ? versionAllowPrint && canPrintDischargeSummary
    : dsPrintAllowed;
  const { dischargeSummary: currentSettings } = printSettings;
  const resolvedHeaderImg = useResolvedAssetUrl({
    moduleType: "dischargeSummary",
    assetKey: "headerImg",
    assetValue: currentSettings?.headerFooter?.header?.headerImg,
    fileType: "fileHeader",
    settingsPath: ["headerFooter", "header", "headerImg"],
  });
  const resolvedFooterImg = useResolvedAssetUrl({
    moduleType: "dischargeSummary",
    assetKey: "footerImg",
    assetValue: currentSettings?.headerFooter?.footer?.footerImg,
    fileType: "fileFooter",
    settingsPath: ["headerFooter", "footer", "footerImg"],
  });
  const footerHeight =
    useSelector(
      (state) =>
        state.printSettings.fileStates?.dischargeSummary?.fileFooter
          ?.renderedFooterImageHeight
    ) ||
    currentSettings?.headerFooter?.footer?.renderedFooterImageHeight;
  const footerReady = !resolvedFooterImg || footerHeight != null;
  const resolvedLogo = useResolvedAssetUrl({
    moduleType: "dischargeSummary",
    assetKey: "logo",
    assetValue: currentSettings?.headerFooter?.header?.logo,
    fileType: "fileLogo",
    settingsPath: ["headerFooter", "header", "logo"],
  });
  const sanitizedSettings = useMemo(() => {
    if (!currentSettings) return currentSettings;
    const next = JSON.parse(JSON.stringify(currentSettings));
    if (resolvedHeaderImg) {
      if (!next.headerFooter) next.headerFooter = {};
      if (!next.headerFooter.header) next.headerFooter.header = {};
      next.headerFooter.header.headerImg = resolvedHeaderImg;
    }
    if (resolvedFooterImg) {
      if (!next.headerFooter) next.headerFooter = {};
      if (!next.headerFooter.footer) next.headerFooter.footer = {};
      next.headerFooter.footer.footerImg = resolvedFooterImg;
    }
    if (resolvedLogo) {
      if (!next.headerFooter) next.headerFooter = {};
      if (!next.headerFooter.header) next.headerFooter.header = {};
      next.headerFooter.header.logo = resolvedLogo;
    }
    return sanitizePrintSettingsForPdf(next);
  }, [currentSettings, resolvedHeaderImg, resolvedFooterImg, resolvedLogo]);
  useEffect(() => {
    const header = currentSettings?.headerFooter?.header || {};
    const other = currentSettings?.headerFooter?.otherSettings || {};
    const candidates = [
      { label: "header.logo", url: header.logo },
      { label: "header.headerImg", url: header.headerImg },
      { label: "otherSettings.signatureImg", url: other.signatureImg },
      { label: "otherSettings.watermarkImg", url: other.watermarkImg },
    ];
    const info = candidates
      .map((item) => {
        const result = getSasExpiryInfo(item.url);
        if (!result) return null;
        return {
          label: item.label,
          url: result.url,
          expiry: result.expiry.toISOString(),
          expired: result.expired,
        };
      })
      .filter(Boolean);
    if (info.length) {
      console.log("[DischargeSummary Preview] SAS image URLs", info);
    }
  }, [currentSettings]);
  const { frequencyList, timingList } = useSelector((state) => state.doctors);
  const patientData = effectiveDischargeData?.patientInformation || {};
  const resolvedPatientInfo = useResolvedPatientInfo(patientDetails);
  const printablePatientInfo = useMemo(
    () => ({
      ...(resolvedPatientInfo || {}),
      mrnNo:
        resolvedPatientInfo?.mrnNo ||
        effectiveDischargeData?.patientInformation?.mrnNo ||
        "",
    }),
    [resolvedPatientInfo, effectiveDischargeData?.patientInformation?.mrnNo]
  );

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      pdfJobRef.current += 1;

      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setDivWidth(divRef.current?.offsetWidth);
  }, [divRef]);

  usePrintPreviewSetup(patientDetails);

  const clearPdfPreview = () => {
    pdfJobRef.current += 1;
    if (pdfUrlRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = null;
    }
    setNumPages(undefined);
    setPrintBlob(null);
    setPdfFile(null);
    setPdfUrl(null);
  };

  useEffect(() => {
    if (!isSharedPreviewRoute || statePatientDetails) return undefined;

    if (!patientIdParam) {
      setPatientDetailsError("Missing patient ID in preview URL.");
      return undefined;
    }

    let cancelled = false;

    const fetchPatientDetails = async () => {
      setPatientDetailsLoading(true);
      setPatientDetailsError("");
      persistGenrxToken(genrxTokenParam);

      const hasExplicitStatusFilter =
        searchParams.has("isDischarged") ||
        searchParams.has("sentForApproval") ||
        searchParams.has("isIntimateDischarged");

      const requestedStatus = {
        isDischarged: toBooleanParam(searchParams.get("isDischarged"), false),
        sentForApproval: toBooleanParam(
          searchParams.get("sentForApproval"),
          false
        ),
        isIntimateDischarged: toBooleanParam(
          searchParams.get("isIntimateDischarged"),
          false
        ),
      };

      const statusAttempts = hasExplicitStatusFilter
        ? [requestedStatus]
        : [
            {
              isDischarged: false,
              sentForApproval: false,
              isIntimateDischarged: false,
            },
            {
              isDischarged: true,
              sentForApproval: false,
              isIntimateDischarged: false,
            },
            {
              isDischarged: false,
              sentForApproval: true,
              isIntimateDischarged: false,
            },
            {
              isDischarged: false,
              sentForApproval: false,
              isIntimateDischarged: true,
            },
          ];

      try {
        let matchedAdmission = null;

        for (const statusParams of statusAttempts) {
          const response = await IpdService.getPatients({
            page: 1,
            limit: 50,
            search: searchParams.get("search") || "",
            ward: searchParams.get("ward") || "",
            patientId: patientIdParam,
            startDate: searchParams.get("startDate") || "",
            endDate: searchParams.get("endDate") || "",
            doctorIdsFilter: searchParams.get("doctorIdsFilter") || "",
            sort: searchParams.get("sort") || "admittedOn:desc",
            genrxToken: genrxTokenParam,
            ...statusParams,
          });

          const patients = Array.isArray(response?.patients)
            ? response.patients
            : [];
          matchedAdmission = admissionIdParam
            ? patients.find(
                (patient) =>
                  String(patient?.admissionId || patient?.admission_id) ===
                  String(admissionIdParam)
              )
            : patients[0];

          if (matchedAdmission) break;
        }

        if (cancelled) return;

        if (!matchedAdmission) {
          setPatientDetailsError(
            "Unable to find admission details for this patient."
          );
          setFetchedPatientDetails(null);
          return;
        }

        setFetchedPatientDetails({
          ...matchedAdmission,
          patient_unique_id:
            matchedAdmission?.patient_unique_id ||
            matchedAdmission?.details?.id,
        });
      } catch (error) {
        if (!cancelled) {
          console.error("Error fetching admission details:", error);
          setPatientDetailsError("Failed to fetch admission details.");
          setFetchedPatientDetails(null);
        }
      } finally {
        if (!cancelled) {
          setPatientDetailsLoading(false);
        }
      }
    };

    fetchPatientDetails();

    return () => {
      cancelled = true;
    };
  }, [
    admissionIdParam,
    genrxTokenParam,
    isSharedPreviewRoute,
    patientIdParam,
    searchParams,
    statePatientDetails,
  ]);

  useEffect(() => {
    // A version preview supplies its own data via navigation state — never fetch the live DS.
    if (isVersionPreview) return undefined;
    if (!currentSummaryKey) return undefined;

    let cancelled = false;

    clearPdfPreview();
    setSummaryError("");
    setLoadedSummaryKey("");

    dispatch(
      getDischargeSummaryData({
        patientId: patientDetails?.details?.id,
        admissionId: patientDetails?.admissionId,
      })
    )
      .then((res) => {
        if (cancelled) return;
        if (res.payload && !res.error) {
          addDischargeDataToStore(res.payload, dispatch);
          setLoadedSummaryKey(currentSummaryKey);
        } else {
          setSummaryError("Failed to fetch discharge summary.");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Error fetching discharge summary data:", error);
          setSummaryError("Failed to fetch discharge summary.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentSummaryKey, dispatch, patientDetails, isVersionPreview]);

  useEffect(() => {
    if (!sanitizedSettings) return;
    if (!footerReady) return;
    if (isVersionPreview) {
      // Preset data from navigation state — render as soon as settings/footer are ready.
      if (!effectiveDischargeData || !Object.keys(effectiveDischargeData).length)
        return;
      makePDFUrl();
      return;
    }
    if (!Object.keys(dischargeSummaryData).length) return;
    if (!currentSummaryKey || loadedSummaryKey !== currentSummaryKey) return;
    makePDFUrl();
  }, [
    sanitizedSettings,
    dischargeSummaryData,
    footerReady,
    printablePatientInfo,
    currentSummaryKey,
    loadedSummaryKey,
    isVersionPreview,
    effectiveDischargeData,
  ]);

  const makePDFUrl = async () => {
    const jobId = ++pdfJobRef.current;

    try {
      const blob = await pdf(
        <PDFGenerator
          settings={sanitizedSettings}
          data={effectiveDischargeData}
          documentType="dischargeSummary"
          patientData={printablePatientInfo}
          frequencyList={frequencyList}
          timingList={timingList}
          forceDraftWatermark={forceDraftWatermark}
          isIpdDynamicDischargeHeadingEnabled={
            isIpdDynamicDischargeHeadingEnabled
          }
        />
      ).toBlob();
      if (!isMountedRef.current || jobId !== pdfJobRef.current) return;

      const nextUrl = URL.createObjectURL(blob);
      const previousUrl = pdfUrlRef.current;

      pdfUrlRef.current = nextUrl;
      setNumPages(undefined);
      setPrintBlob(blob);
      setPdfFile(blob);
      setPdfUrl(nextUrl);

      if (previousUrl) {
        URL.revokeObjectURL(previousUrl);
      }
    } catch (error) {
      if (isMountedRef.current && jobId === pdfJobRef.current) {
        console.error("Error generating PDF:", error);
      }
    }
  };

  const handleDrawerConfigureSettings = () => {
    if (isSharedPreviewRoute) return;

    navigate("/ipd/discharge-summary/configure-print-settings", {
      state: {
        moduleType: "dischargeSummary",
        data: dischargeSummaryData,
        printSettings: currentSettings,
        returnPath: "/ipd/discharge-summary/preview",
        patientDetails,
        returnTo: state?.returnTo,
      },
    });
  };

  function onDocumentLoadSuccess(successEvent) {
    if (!isMountedRef.current) return;

    setNumPages(successEvent?.numPages);
  }

  const handlePrintClick = () => {
    printDischargeSummary(printBlob, patientData.patientId);
  };

  const handleDownloadClick = () => {
    handleDownloadDischargeSummary(pdfUrl, printBlob, patientData);
  };

  const handleBackToSummary = () => {
    if (isSharedPreviewRoute) return;

    // Patient details is hidden from the receptionist iframe, so back has to
    // return to the listing the preview was opened from.
    if (isReceptionistDashboard()) {
      // Never fall through to patient-details here: returnTo can be lost across
      // the configure-print-settings round trip.
      navigate(state?.returnTo || "/ipd/inPatients", { replace: true });
      return;
    }

    navigate("/ipd/patient-details", {
      state: {
        ...state,
        patientDetails,
        activeTab: "dischargeSummary",
        isEditable: false,
        fromTab,
      },
      replace: true
    });
  };

  return {
    navigate,
    divRef,
    divWidth,
    numPages,
    printBlob,
    pdfFile,
    pdfUrl,
    patientDetailsLoading,
    patientDetailsError,
    summaryError,
    state,
    fromTab,
    versionPreview,
    isVersionPreview,
    versionAllowPrint,
    isSharedPreviewRoute,
    patientDetails,
    dischargeSummaryData,
    effectiveDischargeData,
    dsPrintAllowed,
    effectivePrintAllowed,
    currentSettings,
    patientData,
    handleDrawerConfigureSettings,
    onDocumentLoadSuccess,
    handlePrintClick,
    handleDownloadClick,
    handleBackToSummary,
  };
}
