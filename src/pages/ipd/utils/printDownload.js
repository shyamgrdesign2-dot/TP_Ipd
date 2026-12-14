import { pdf } from "@react-pdf/renderer";
import { PDFGenerator } from "../../../components/PDFGenerator";
import { downloadDocument, printDocument } from "../dischargeSummary/utils/helper";
import { sanitizePrintSettingsForPdf } from "../../../utils/printSettings";
import { resolvePatientInfoForPdf } from "../../../hooks/useTpmlReferenceId";
import { store } from "../../../redux/store";
import {
  downloadWrittenNotes,
  FORM_KEY_BY_DOC_TYPE,
  hydrateWrittenImagesForPdf,
  mapNotesForPrint,
  printWrittenNotes,
} from "../tabRx/utils/tabRxExport";

const isHttpUrl = (value) => typeof value === "string" && /^https?:\/\//i.test(value);

const prepareSettingsForPdf = (documentType, settings) => {
  if (!settings) return settings;
  const state = store.getState();
  const fileStates = state?.printSettings?.fileStates || {};
  const moduleType = settingsKeyByDocType[documentType];
  const moduleFiles = moduleType ? fileStates[moduleType] || {} : {};

  const resolveAsset = (pathVal, fileObj) =>
    (fileObj && isHttpUrl(fileObj.showFile) && fileObj.showFile) || pathVal;

  const next = JSON.parse(JSON.stringify(settings));
  const header =
    next?.headerFooter?.header || next?.header_footer?.header || next?.headerFooter?.header || {};
  const footer =
    next?.headerFooter?.footer || next?.header_footer?.footer || next?.headerFooter?.footer || {};

  const fileHeader = moduleFiles.fileHeader;
  const fileFooter = moduleFiles.fileFooter;
  const fileLogo = moduleFiles.fileLogo;

  if (fileHeader) {
    if (fileHeader.showFile) header.headerImg = resolveAsset(header.headerImg, fileHeader);
  }
  if (fileLogo) {
    if (fileLogo.showFile) header.logo = resolveAsset(header.logo, fileLogo);
  }
  if (fileFooter) {
    if (fileFooter.showFile) footer.footerImg = resolveAsset(footer.footerImg, fileFooter);
    if (fileFooter.renderedFooterImageHeight != null) {
      footer.renderedFooterImageHeight = fileFooter.renderedFooterImageHeight;
    }
  }

  if (next.headerFooter) {
    next.headerFooter.header = { ...(next.headerFooter.header || {}), ...header };
    next.headerFooter.footer = { ...(next.headerFooter.footer || {}), ...footer };
  }

  if (next.header_footer) {
    next.header_footer.header = { ...(next.header_footer.header || {}), ...header };
    next.header_footer.footer = { ...(next.header_footer.footer || {}), ...footer };
  }

  return sanitizePrintSettingsForPdf(next);
};

const firstNonEmpty = (...values) =>
  values.find(
    (value) =>
      value !== null &&
      value !== undefined &&
      String(value).trim() !== "" &&
      String(value).trim().toLowerCase() !== "undefined" &&
      String(value).trim().toLowerCase() !== "null"
  ) || "";

export const generatePdfBlob = async (documentType, settings, data, patientDetails, frequencyList, timingList) => {
  if (!settings) throw new Error("Missing print settings");
  const prepared = prepareSettingsForPdf(documentType, settings);
  const resolvedPatientData = await resolvePatientInfoForPdf(patientDetails);
  const patientData =
    documentType === "dischargeSummary"
      ? {
          ...resolvedPatientData,
          mrnNo: firstNonEmpty(
            resolvedPatientData?.mrnNo,
            data?.patientInformation?.mrnNo
          ),
        }
      : resolvedPatientData;

  // Inline handwritten page images as data URLs before react-pdf runs.
  // Remote https/blob src in <Image> can hang pdf().toBlob() forever (UI freeze).
  const printableData = await hydrateWrittenImagesForPdf(data);

  const hasWrittenWithoutPages = (() => {
    const walk = (node) => {
      if (!node) return false;
      if (Array.isArray(node)) return node.some(walk);
      if (typeof node !== "object") return false;
      if (
        node.isWritten &&
        Array.isArray(node.writtenPageUrls) &&
        !node.writtenPageUrls.some(Boolean)
      ) {
        return true;
      }
      return Object.keys(node).some((k) => {
        if (k === "writtenPageUrls") return false;
        return walk(node[k]);
      });
    };
    return walk(printableData);
  })();

  if (hasWrittenWithoutPages) {
    throw new Error(
      "Could not load handwritten page images for print. Try again."
    );
  }

  const element = (
    <PDFGenerator
      settings={prepared}
      data={printableData}
      documentType={documentType}
      patientData={patientData}
      frequencyList={frequencyList}
      timingList={timingList}
    />
  );

  // Hard ceiling so a stuck image never freezes the portal indefinitely.
  const PDF_TIMEOUT_MS = 90000;
  let timer;
  try {
    return await Promise.race([
      pdf(element).toBlob(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                "PDF generation timed out. Try again, or print Digital instead."
              )
            ),
          PDF_TIMEOUT_MS
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const printWithGenerator = async (
  documentType,
  settings,
  data,
  patientDetails,
  frequencyList,
  timingList
) => {
  const blob = await generatePdfBlob(documentType, settings, data, patientDetails, frequencyList, timingList);
  const patientId = patientDetails?.details?.id;
  printDocument(blob, patientId, documentType);
};

export const downloadWithGenerator = async (
  documentType,
  settings,
  data,
  patientDetails,
  frequencyList,
  timingList
) => {
  const blob = await generatePdfBlob(documentType, settings, data, patientDetails, frequencyList, timingList);
  const url = URL.createObjectURL(blob);
  try {
    await downloadDocument(url, blob, patientDetails, documentType);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
};

// Mapping between document type and settings key
const settingsKeyByDocType = {
  dischargeSummary: "dischargeSummary",
  assessments: "assessments",
  progressNotes: "progressNotes",
  consultationNotes: "consultationNotes",
  otNotes: "otNotes",
  crossReferral: "crossReferral",
  admissionDetails: "admissionDetails",
};

// Build the data object expected by PDFGenerator for each document type
export const buildPdfData = async (
  documentType,
  patientDetails,
  rawData,
  options = {}
) => {
  const formKey = FORM_KEY_BY_DOC_TYPE[documentType];

  // Write Form notes need isWritten/writtenPageUrls or reviewed → typed mapping
  // (card print already maps; date-group / page toolbar still pass raw API rows).
  const mapIfWriteForm = async (data) => {
    if (!formKey) return data;
    return mapNotesForPrint(data, formKey, options);
  };

  if (documentType === "progressNotes") {
    const patientInformation = await resolvePatientInfoForPdf(patientDetails);
    const progressNotes = await mapIfWriteForm(rawData);
    return { patientInformation, progressNotes };
  }

  if (documentType === "consultationNotes") {
    const list = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];
    const mapped = await mapIfWriteForm(list);
    return Array.isArray(rawData) ? mapped : mapped[0] ?? rawData;
  }

  if (documentType === "otNotes") {
    const list = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];
    return mapIfWriteForm(list);
  }

  if (documentType === "assessments") {
    // A card print passes one already-mapped note inside an array.
    // The typed page passes the assessment bag itself.
    const raw = Array.isArray(rawData) ? rawData[0] : rawData;
    const source = raw?.assessment
      ? raw
      : raw
        ? { assessment: raw, _id: raw._id }
        : null;
    if (!source) return rawData;
    const mapped = await mapIfWriteForm([source]);
    const item = mapped[0];
    if (!item) return rawData;
    const bag = item.assessment || item;
    return {
      ...bag,
      createdByName: item.createdByName || bag.createdByName,
    };
  }

  if (documentType === "crossReferral") {
    const list = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];
    return mapIfWriteForm(list);
  }

  // For other types, pass through rawData
  return rawData;
};

const SETTINGS_PREP_TIMEOUT_MS = 30000;

const withTimeout = (work, ms, timeoutMessage) => {
  let timer;
  return Promise.race([
    Promise.resolve().then(work),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(timeoutMessage)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
};

const stripWrittenPageUrls = (node, seen = new WeakSet()) => {
  if (!node || typeof node !== "object") return node;
  if (seen.has(node)) return node;
  seen.add(node);
  if (Array.isArray(node)) {
    return node.map((item) => stripWrittenPageUrls(item, seen));
  }
  const out = { ...node };
  if (Array.isArray(out.writtenPageUrls)) out.writtenPageUrls = [];
  Object.keys(out).forEach((key) => {
    if (key === "writtenPageUrls") return;
    const value = out[key];
    if (value && typeof value === "object") {
      out[key] = stripWrittenPageUrls(value, seen);
    }
  });
  return out;
};

/**
 * Same note mapping as print, with a time limit. Handwritten scans are left
 * out of this payload: they are large data URLs, and putting them in history
 * state freezes the tab or reloads this page with no state.
 */
export const prepareModuleSettingsData = async (
  documentType,
  patientDetails,
  rawData
) => {
  const mapped = await withTimeout(
    () => buildPdfData(documentType, patientDetails, rawData),
    SETTINGS_PREP_TIMEOUT_MS,
    "Could not open print settings. Try again."
  );
  return stripWrittenPageUrls(mapped);
};

// Generic data presence check
export const hasPrintableData = (data) => {
  if (!data) return false;
  if (Array.isArray(data)) return data.length > 0;
  if (typeof data === "object") return Object.keys(data).length > 0;
  return !!data;
};

export const printModule = async (
  documentType,
  printSettings,
  patientDetails,
  rawData,
  frequencyList = [],
  timingList = [],
  options = {}
) => {
  const formKey = FORM_KEY_BY_DOC_TYPE[documentType];

  // Written = handwritten page images only (HTML print). Skip typed notes and
  // never go through react-pdf (that path freezes the UI on large images).
  if (options?.mode === "written") {
    await printWrittenNotes(
      rawData,
      formKey || "progress",
      patientDetails
    );
    return;
  }

  const settingsKey = settingsKeyByDocType[documentType];
  const settings = settingsKey ? printSettings?.[settingsKey] : undefined;
  if (!settings) {
    throw new Error("Print settings are not configured for this module.");
  }
  const data = await buildPdfData(
    documentType,
    patientDetails,
    rawData,
    options
  );
  if (!hasPrintableData(data)) {
    throw new Error(
      options?.mode === "digital"
        ? "There are no digital entries to print."
        : "Nothing to print for the selected notes."
    );
  }
  await printWithGenerator(
    documentType,
    settings,
    data,
    patientDetails,
    frequencyList,
    timingList
  );
};

export const downloadModule = async (
  documentType,
  printSettings,
  patientDetails,
  rawData,
  frequencyList = [],
  timingList = [],
  options = {}
) => {
  const formKey = FORM_KEY_BY_DOC_TYPE[documentType];

  if (options?.mode === "written") {
    await downloadWrittenNotes(
      rawData,
      formKey || "progress",
      patientDetails
    );
    return;
  }

  const settingsKey = settingsKeyByDocType[documentType];
  const settings = settingsKey ? printSettings?.[settingsKey] : undefined;
  if (!settings) {
    throw new Error("Print settings are not configured for this module.");
  }
  const data = await buildPdfData(
    documentType,
    patientDetails,
    rawData,
    options
  );
  if (!hasPrintableData(data)) {
    throw new Error(
      options?.mode === "digital"
        ? "There are no digital entries to download."
        : "Nothing to download for the selected notes."
    );
  }
  await downloadWithGenerator(
    documentType,
    settings,
    data,
    patientDetails,
    frequencyList,
    timingList
  );
};
