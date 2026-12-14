/**
 * useDischargeSummaryReadonlyController: behaviour of the read-only Discharge Summary preview
 * (PDF build with PDFGenerator, print, download and the imperative handle the host's toolbar
 * calls), shared by the legacy view (DischargeSummaryReadonly.jsx) and the v2 view
 * (v2/discharge/preview/DischargeSummaryDocumentV2.jsx).
 * Moved VERBATIM from DischargeSummaryReadonly.jsx lines 35-196 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 *
 * @param {object} props  the component props ({ data, forceDraftWatermark })
 * @param {object} ref    the forwarded ref (receives { handlePrintClick, handleDownloadClick })
 */
import React, {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { pdf } from "@react-pdf/renderer";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { PDFGenerator } from "../../../components/PDFGenerator";
import {
  handleDownloadDischargeSummary,
  printDischargeSummary,
} from "./utils/helper";

import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { useResolvedPatientInfo } from "../../../hooks/useTpmlReferenceId";
import { GB_IPD_DYNAMIC_DISCHARGE_HEADING } from "../../../utils/constants";
import {
  getSasExpiryInfo,
  sanitizePrintSettingsForPdf,
} from "../../../utils/printSettings";
import useResolvedAssetUrl from "../../../hooks/useResolvedAssetUrl";

export default function useDischargeSummaryReadonlyController(props, ref) {
  const isIpdDynamicDischargeHeadingEnabled = useFeatureIsOn(
    GB_IPD_DYNAMIC_DISCHARGE_HEADING
  );
  const divRef = useRef(null);
  const [divWidth, setDivWidth] = useState(0);
  const [numPages, setNumPages] = useState();
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const [printBlob, setPrintBlob] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const { printSettings } = useSelector((state) => state.printSettings);
  const { actualDischargeSummaryData: reduxDischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  // Optional override — the patient-details screen passes the active edition (e.g. an in-progress
  // revision draft) so this preview shows the latest working document instead of the store copy.
  const dischargeSummaryData =
    props.data && Object.keys(props.data).length
      ? props.data
      : reduxDischargeSummaryData;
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
      console.log("[DischargeSummary Readonly] SAS image URLs", info);
    }
  }, [currentSettings]);
  const { frequencyList, timingList } = useSelector((state) => state.doctors);
  const patientData = dischargeSummaryData?.patientInformation || {};
  const resolvedPatientInfo = useResolvedPatientInfo(patientDetails);
  const printablePatientInfo = useMemo(
    () => ({
      ...(resolvedPatientInfo || {}),
      mrnNo:
        resolvedPatientInfo?.mrnNo ||
        dischargeSummaryData?.patientInformation?.mrnNo ||
        "",
    }),
    [resolvedPatientInfo, dischargeSummaryData?.patientInformation?.mrnNo]
  );
  const isLoading = !Object.keys(dischargeSummaryData).length || !pdfUrl;

  useEffect(() => {
    setDivWidth(divRef.current?.offsetWidth);
  }, [divRef]);

  useEffect(() => {
    if (!sanitizedSettings) return;
    if (!Object.keys(dischargeSummaryData).length) return;
    if (!footerReady) return;
    makePDFUrl();
  }, [sanitizedSettings, dischargeSummaryData, footerReady, printablePatientInfo]);

  const makePDFUrl = async () => {
    try {
      const blob = await pdf(
        <PDFGenerator
          settings={sanitizedSettings}
          data={dischargeSummaryData}
          documentType="dischargeSummary"
          patientData={printablePatientInfo}
          frequencyList={frequencyList}
          timingList={timingList}
          forceDraftWatermark={!!props.forceDraftWatermark}
          isIpdDynamicDischargeHeadingEnabled={
            isIpdDynamicDischargeHeadingEnabled
          }
        />
      ).toBlob();
      setPdfUrl(URL.createObjectURL(blob));
    } catch (error) {
      console.error("Error generating PDF:", error);
    }
  };

  async function onDocumentLoadSuccess(successEvent) {
    setNumPages(successEvent?.numPages);
    const data = await successEvent.getData();
    const blob = new Blob([data], { type: "application/pdf" });
    setPrintBlob(blob);
  }

  const handlePrintClick = () => {
    printDischargeSummary(printBlob, patientData.patientId);
  };

  const handleDownloadClick = () => {
    handleDownloadDischargeSummary(pdfUrl, printBlob, patientData);
  };

  useImperativeHandle(ref, () => ({
    handlePrintClick,
    handleDownloadClick,
  }));

  return {
    isIpdDynamicDischargeHeadingEnabled,
    divRef,
    divWidth,
    setDivWidth,
    numPages,
    setNumPages,
    patientDetails,
    printBlob,
    setPrintBlob,
    pdfUrl,
    setPdfUrl,
    printSettings,
    dischargeSummaryData,
    currentSettings,
    sanitizedSettings,
    footerReady,
    frequencyList,
    timingList,
    patientData,
    printablePatientInfo,
    isLoading,
    makePDFUrl,
    onDocumentLoadSuccess,
    handlePrintClick,
    handleDownloadClick,
  };
}
