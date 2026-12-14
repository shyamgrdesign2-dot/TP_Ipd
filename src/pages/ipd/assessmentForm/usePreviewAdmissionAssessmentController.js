/**
 * usePreviewAdmissionAssessmentController: behaviour of the Admission Assessment print preview
 * page (route /ipd/admission-assessment/preview), shared by the legacy view
 * (assessmentForm/PreviewAdmissionAssessment.jsx) and the v2 view
 * (v2/assessment/preview/print/PreviewAdmissionAssessmentV2.jsx).
 * Moved VERBATIM from PreviewAdmissionAssessment.jsx lines 32-223 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays. The PDF document body (PDFGenerator) is
 * untouched. Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { pdf } from "@react-pdf/renderer";
import { PDFGenerator } from "../../../components/PDFGenerator";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { getAssessmentsData } from "../../../redux/ipd/assessmentsFormSlice";
import {
  handleDownloadDischargeSummary,
  printDischargeSummary,
} from "../dischargeSummary/utils/helper";
import usePrintPreviewSetup from "../../../hooks/usePrintPreviewSetup";
import useResolvedAssetUrl from "../../../hooks/useResolvedAssetUrl";
import { useResolvedPatientInfo } from "../../../hooks/useTpmlReferenceId";
import { sanitizePrintSettingsForPdf } from "../../../utils/printSettings";
import { mapNotesForPrint } from "../tabRx/utils/tabRxExport";

const usePreviewAdmissionAssessmentController = () => {
  const navigate = useNavigate();
  const divRef = useRef(null);
  const [divWidth, setDivWidth] = useState(0);
  const [numPages, setNumPages] = useState();
  const [printBlob, setPrintBlob] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const { state } = useLocation();
  const { patientDetails, fromTab } = state || {};
  const resolvedPatientInfo = useResolvedPatientInfo(patientDetails);
  const dispatch = useDispatch();
  const { printSettings } = useSelector((state) => state.printSettings);
  const { assessmentsData } = useSelector((state) => state.assessment);
  const { assessments: currentSettings } = printSettings;
  const { frequencyList, timingList } = useSelector((state) => state.doctors);
  const footerHeight =
    useSelector(
      (state) =>
        state.printSettings.fileStates?.assessments?.fileFooter
          ?.renderedFooterImageHeight
    ) ||
    currentSettings?.headerFooter?.footer?.renderedFooterImageHeight;
  const footerImg = currentSettings?.headerFooter?.footer?.footerImg || null;

  const resolvedHeaderImg = useResolvedAssetUrl({
    moduleType: "assessments",
    assetKey: "headerImg",
    assetValue: currentSettings?.headerFooter?.header?.headerImg,
    fileType: "fileHeader",
    settingsPath: ["headerFooter", "header", "headerImg"],
  });
  const resolvedFooterImg = useResolvedAssetUrl({
    moduleType: "assessments",
    assetKey: "footerImg",
    assetValue: currentSettings?.headerFooter?.footer?.footerImg,
    fileType: "fileFooter",
    settingsPath: ["headerFooter", "footer", "footerImg"],
  });
  const resolvedLogo = useResolvedAssetUrl({
    moduleType: "assessments",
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

  const sanitizedWithFooterDimensions = useMemo(() => {
    if (!sanitizedSettings) return sanitizedSettings;
    if (!footerHeight) return sanitizedSettings;
    const headerFooter = sanitizedSettings.headerFooter || {};
    const footer = headerFooter.footer || {};
    if (!footer.footerImg) return sanitizedSettings;
    return {
      ...sanitizedSettings,
      headerFooter: {
        ...headerFooter,
        footer: {
          ...footer,
          renderedFooterImageHeight: footerHeight,
        },
      },
    };
  }, [sanitizedSettings, footerHeight]);

  const footerReady = !resolvedFooterImg || footerHeight != null;
  //   const patientData = dischargeSummaryData?.patientInformation || {};

  useEffect(() => {
    setDivWidth(divRef.current?.offsetWidth);
  }, [divRef]);

  usePrintPreviewSetup();

  useEffect(() => {
    if (
      patientDetails?.details?.id &&
      (!assessmentsData ||
        (assessmentsData && !Object.keys(assessmentsData).length))
    )
      dispatch(
        getAssessmentsData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
        })
      )
        .then((res) => {
          if (res.payload && !res.error) {
            // addDischargeDataToStore(res.payload, dispatch);
          }
        })
        .catch((error) => {
          console.error("Error fetching discharge summary data:", error);
        });
  }, []);

  useEffect(() => {
    if (
      sanitizedWithFooterDimensions &&
      Object.keys(assessmentsData).length &&
      footerReady
    ) {
      makePDFUrl();
    }
  }, [sanitizedWithFooterDimensions, assessmentsData, footerReady, resolvedPatientInfo]);

  const makePDFUrl = async () => {
    try {
      // Same Write Form mapping as printModule (written images / digitized typed).
      const mapped = await mapNotesForPrint(
        [{ assessment: assessmentsData }],
        "assessment"
      );
      const item = mapped[0];
      const data = item?.assessment
        ? {
            ...item.assessment,
            createdByName: item.createdByName,
          }
        : assessmentsData;
      const blob = await pdf(
        <PDFGenerator
          settings={sanitizedWithFooterDimensions}
          data={data}
          documentType="assessments"
          patientData={resolvedPatientInfo}
          frequencyList={frequencyList}
          timingList={timingList}
        />
      ).toBlob();
      setPdfUrl(URL.createObjectURL(blob));
    } catch (error) {
      console.error("Error generating PDF:", error);
    }
  };

  const handleDrawerConfigureSettings = () => {
    navigate("/ipd/admission-assessment/configure-print-settings", {
      state: {
        moduleType: "assessments",
        data: assessmentsData,
        printSettings: currentSettings,
        returnPath: "/ipd/admission-assessment/preview",
        patientDetails,
      },
    });
  };

  async function onDocumentLoadSuccess(successEvent) {
    setNumPages(successEvent?.numPages);
    const data = await successEvent.getData();
    const blob = new Blob([data], { type: "application/pdf" });
    setPrintBlob(blob);
  }

  const handlePrintClick = () => {
    printDischargeSummary(printBlob, patientDetails?.details?.id);
  };

  const handleDownloadClick = () => {
    handleDownloadDischargeSummary(
      pdfUrl,
      printBlob,
      patientDetails?.details?.id
    );
  };

  const handleBackToSummary = () => {
    navigate(`/ipd/patient-details`, {
      state: { ...state, activeTab: "assessment", isEditable: false, fromTab },
      replace: true,
    });
  };

  return {
    navigate,
    divRef,
    divWidth,
    setDivWidth,
    numPages,
    setNumPages,
    printBlob,
    setPrintBlob,
    pdfUrl,
    setPdfUrl,
    state,
    patientDetails,
    fromTab,
    resolvedPatientInfo,
    dispatch,
    printSettings,
    assessmentsData,
    currentSettings,
    frequencyList,
    timingList,
    footerHeight,
    footerImg,
    resolvedHeaderImg,
    resolvedFooterImg,
    resolvedLogo,
    sanitizedSettings,
    sanitizedWithFooterDimensions,
    footerReady,
    makePDFUrl,
    handleDrawerConfigureSettings,
    onDocumentLoadSuccess,
    handlePrintClick,
    handleDownloadClick,
    handleBackToSummary,
  };
};

export default usePreviewAdmissionAssessmentController;
