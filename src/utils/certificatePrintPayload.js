import React from "react";
import { pdf } from "@react-pdf/renderer";
import ViewCertificatePDF from "../components/print_settings/ViewCertificatePDF";
import PDFGenerator from "../components/PDFGenerator/PDFGenerator";
import { NORMAL } from "./constants";
import { store } from "../redux/store";
import { getPrintSettings } from "../redux/ipd/printSettingsSlice";
import { sanitizePrintSettingsForPdf } from "./printSettings";
import { resolveCertificatePatientInfo } from "./certificatePatientInfo";

const isIpdMedicalCertificateSettings = (settings) =>
  Boolean(settings && settings.headerFooter);

const getMedicalCertificateSettingsFromStore = () => {
  const state = store.getState();
  const printSettingsRoot = state?.printSettings || {};
  return (
    printSettingsRoot.draftSettings?.medicalCertificate ||
    printSettingsRoot.printSettings?.medicalCertificate ||
    null
  );
};

const ensureMedicalCertificateSettings = async () => {
  let settings = getMedicalCertificateSettingsFromStore();
  if (isIpdMedicalCertificateSettings(settings)) {
    return settings;
  }

  try {
    await store.dispatch(getPrintSettings());
  } catch (error) {
    console.error("Failed to fetch print settings for certificate", error);
  }

  return getMedicalCertificateSettingsFromStore();
};

export const renderCertificatePayloadToBlob = async (
  payload,
  { mode = NORMAL, patient_data, patientDetails } = {}
) => {
  if (!payload) {
    return null;
  }

  const {
    printSettings,
    fileHeader,
    fileFooter,
    fileLogo,
    fileWatermark,
    fileSignature,
    patientCertificate,
    doctorData,
  } = payload;

  const title = patientCertificate?.title || "";
  const content = patientCertificate?.content || "";

  const ipdSettings = await ensureMedicalCertificateSettings();
  if (isIpdMedicalCertificateSettings(ipdSettings)) {
    const sanitized = sanitizePrintSettingsForPdf(ipdSettings);
    const patientData = await resolveCertificatePatientInfo(
      patient_data,
      patientDetails
    );
    return pdf(
      <PDFGenerator
        settings={sanitized}
        data={{ title, content }}
        documentType="medicalCertificate"
        patientData={patientData || {}}
      />
    ).toBlob();
  }

  // Legacy OPD-shaped payload fallback
  return pdf(
    <ViewCertificatePDF
      mode={mode}
      printSettings={printSettings}
      fileHeader={fileHeader}
      fileFooter={fileFooter}
      fileLogo={fileLogo}
      fileWatermark={fileWatermark}
      fileSignature={fileSignature}
      heading={title}
      content={content}
      doctorData={doctorData}
    />
  ).toBlob();
};
