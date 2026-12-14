// Write Form persistence (images + Presco keys) for Progress / Consultant / OT Notes.
import { v4 as uuidv4 } from "uuid";
import dayjs from "dayjs";
import { DIGITIZE_STATUS } from "../constants";
import { uploadWrittenPageBlobs, extractSmartIpdUuid } from "./prescoUpload";
import { digitizePrescoPages, listPrescoTemplates } from "./prescoApi";
import {
  getFormAdapter,
  isPrescoFormKey,
  isWrittenNoteRow,
} from "./formAdapters";
import { saveWrittenDischargeSummary } from "./dischargeWrittenSave";

const LOG = (method, payload) => {
  // eslint-disable-next-line no-console
  console.log(`[writtenEntriesApi] ${method}`, payload);
};

const listeners = new Set();

export const subscribeTabRx = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

const emit = (change) => {
  listeners.forEach((cb) => {
    try {
      cb(change);
    } catch (e) {
      console.error("[writtenEntriesApi] listener failed", e);
    }
  });
};

/** Progress note row has handwritten page file names (Write Form). */
export const isWrittenProgressNote = (row) =>
  isWrittenNoteRow(row, "progressNotes");

export const isWrittenConsultantNote = (row) =>
  isWrittenNoteRow(row, "consultationNotes");

export const isWrittenOtNote = (row) => isWrittenNoteRow(row, "otNotes");

export const isWrittenAssessment = (row) =>
  isWrittenNoteRow(row, "assessment");

export const isWrittenCrossReferral = (row) =>
  isWrittenNoteRow(row, "crossReferral");

export const isWrittenFormNote = (row, formKey = "progress") => {
  const adapter = getFormAdapter(formKey);
  return isWrittenNoteRow(row, adapter.bagKey);
};

/**
 * Map an API row → TabRx timeline entry.
 * Digital is "not digitized" until reviewedData exists.
 */
export const unwrapRowToTabRx = (row, formKey = "progress") => {
  if (!row) return null;
  const adapter = getFormAdapter(formKey);
  const bag = row[adapter.bagKey] || row;
  const smartIpdFiles = bag.smartIpdFiles || row.smartIpdFiles || [];
  const ocrData = bag.ocrData ?? row.ocrData ?? null;
  const reviewedData = bag.reviewedData ?? row.reviewedData ?? null;
  const prescoTemplateId =
    bag.prescoTemplateId || row.prescoTemplateId || null;
  const smartIpdUuid =
    bag.smartIpdUuid ||
    row.smartIpdUuid ||
    extractSmartIpdUuid(smartIpdFiles[0]) ||
    null;
  const entryDate =
    bag.date || bag.time || row.createdAt || row.entryDate;
  return {
    id: row._id || row.id,
    _id: row._id || row.id,
    formKey: adapter.formKey,
    admissionId: row.admissionId,
    patientId: row.patientId,
    entryDate,
    createdAt: row.createdAt || entryDate,
    timePeriod: bag.timePeriod || bag.period || row.timePeriod,
    smartIpdFiles,
    smartIpdUuid,
    ocrData,
    reviewedData,
    prescoTemplateId,
    pageMetadata: bag.pageMetadata || row.pageMetadata || null,
    raw: row,
    [adapter.bagKey]: bag,
    digitization: {
      status: reviewedData ? DIGITIZE_STATUS.DONE : DIGITIZE_STATUS.NONE,
      data: reviewedData
        ? { __reviewed: true, __values: reviewedData }
        : null,
      ocrPending: !!ocrData && !reviewedData,
    },
    canvasData: null,
    pageImages: [],
    pageUrls: [],
    contentVersion: bag.contentVersion || 1,
    createdBy: row.createdByName
      ? {
          id: row.createdBy || row.doctorId,
          name: row.createdByName,
          role: row.createdByRole,
        }
      : null,
  };
};

/** @deprecated use unwrapRowToTabRx(row, "progress") */
export const unwrapProgressNoteToTabRx = (row) =>
  unwrapRowToTabRx(row, "progress");

const fetchFormList = async (formKey, patientId, admissionId) => {
  const adapter = getFormAdapter(formKey);
  return adapter.list({ patientId, admissionId });
};

export const getTabRxEntry = async (
  id,
  { patientId, admissionId, formKey = "progress" } = {}
) => {
  LOG("getTabRxEntry", { id, patientId, admissionId, formKey });
  if (!id || !patientId || !admissionId || !isPrescoFormKey(formKey)) {
    return null;
  }
  try {
    const list = await fetchFormList(formKey, patientId, admissionId);
    const row = list.find((r) => String(r._id || r.id) === String(id));
    return row ? unwrapRowToTabRx(row, formKey) : null;
  } catch (e) {
    console.error("[writtenEntriesApi] get failed", e);
    return null;
  }
};

export const listTabRxEntries = async ({
  admissionId,
  patientId,
  formKey = "progress",
} = {}) => {
  LOG("listTabRxEntries", { admissionId, patientId, formKey });
  if (!admissionId || !patientId || !isPrescoFormKey(formKey)) return [];
  try {
    const list = await fetchFormList(formKey, patientId, admissionId);
    return list
      .filter((row) => isWrittenFormNote(row, formKey))
      .map((row) => unwrapRowToTabRx(row, formKey));
  } catch (e) {
    console.error("[writtenEntriesApi] list failed", e);
    return [];
  }
};

/**
 * All API rows for a form (typed + written), unwrapped.
 * Used for single-entry forms (Assessment) so Write reopen loads the same doc.
 */
export const listAllFormEntries = async ({
  admissionId,
  patientId,
  formKey = "progress",
} = {}) => {
  LOG("listAllFormEntries", { admissionId, patientId, formKey });
  if (!admissionId || !patientId || !isPrescoFormKey(formKey)) return [];
  try {
    const list = await fetchFormList(formKey, patientId, admissionId);
    return list
      .map((row) => unwrapRowToTabRx(row, formKey))
      .filter(Boolean);
  } catch (e) {
    console.error("[writtenEntriesApi] listAll failed", e);
    return [];
  }
};

/**
 * Hybrid gate: published Presco template for this formKey, or null → Snap path.
 */
export const resolvePrescoTemplate = async (formKey = "progress") => {
  const templates = await listPrescoTemplates({ type: "ipd", formKey });
  if (!templates?.length) return null;
  return templates[0];
};

/** Find a published Presco template by id (for reopen / digitize with known templateId). */
export const resolvePrescoTemplateById = async (
  templateId,
  formKey = "progress"
) => {
  if (!templateId) return null;
  const templates = await listPrescoTemplates({ type: "ipd", formKey });
  const list = Array.isArray(templates) ? templates : [];
  return (
    list.find((t) => String(t.id) === String(templateId)) ||
    list.find((t) => String(t._id) === String(templateId)) ||
    null
  );
};

/** Load formJson for an entry's Presco template (digitize review right pane). */
export const loadPrescoFormJson = async ({
  formKey = "progress",
  templateId,
} = {}) => {
  try {
    let template = null;
    if (templateId) {
      template = await resolvePrescoTemplateById(templateId, formKey);
    }
    if (!template) {
      template = await resolvePrescoTemplate(formKey);
    }
    const formJson = template?.formJson || null;
    return {
      template,
      templateId: template?.id || templateId || null,
      formJson:
        formJson && typeof formJson === "object" && Array.isArray(formJson.sections)
          ? formJson
          : null,
    };
  } catch (e) {
    console.error("[writtenEntriesApi] loadPrescoFormJson failed", e);
    return { template: null, templateId: templateId || null, formJson: null };
  }
};

/**
 * Save written pages + optional digitize/review keys.
 * PUT replaces the whole nested bag — always merge prior fields.
 */
export const saveTabRxEntry = async (entry) => {
  const {
    patientId,
    admissionId,
    entryDate,
    timePeriod,
    pageImages,
    pageMetadata,
    smartIpdFiles: existingFiles,
    ocrData,
    reviewedData,
    prescoTemplateId,
    id,
    _id,
    createdBy,
    skipUpload,
    clearReviewed,
    formKey = "progress",
    procedureName,
    surgeryEndTime,
    primarySurgeon,
  } = entry || {};

  const noteId = id || _id;

  if (!patientId || !admissionId) {
    throw new Error("patientId and admissionId are required");
  }
  // Unknown keys must not fall through to the Progress adapter.
  if (!isPrescoFormKey(formKey)) {
    throw new Error(`Write Form is not enabled for formKey=${formKey}`);
  }

  const adapter = getFormAdapter(formKey);

  LOG("saveTabRxEntry", {
    id: noteId,
    admissionId,
    formKey: adapter.formKey,
    pageCount: pageImages?.length,
    hasOcr: ocrData !== undefined,
    hasReviewed: reviewedData !== undefined,
    skipUpload,
  });

  if (!isPrescoFormKey(adapter.formKey)) {
    throw new Error(`Write Form is not enabled for formKey=${formKey}`);
  }

  // Load existing note so PUT does not wipe undeclared / typed fields.
  let prior = {};
  if (noteId) {
    try {
      const list = await fetchFormList(adapter.formKey, patientId, admissionId);
      const row = list.find((r) => String(r._id || r.id) === String(noteId));
      prior = row?.[adapter.bagKey] || {};
    } catch (e) {
      console.warn("[writtenEntriesApi] could not load prior note for merge", e);
    }
  }

  let priorFileNames = existingFiles?.length
    ? [...existingFiles]
    : Array.isArray(prior.smartIpdFiles)
      ? [...prior.smartIpdFiles]
      : [];
  let entryUuid =
    entry?.smartIpdUuid ||
    prior.smartIpdUuid ||
    extractSmartIpdUuid(priorFileNames[0]) ||
    undefined;

  let fileNames = priorFileNames;

  if (!skipUpload && pageImages?.length) {
    const uploaded = await uploadWrittenPageBlobs({
      blobs: pageImages,
      entryUuid,
      existingFileNames: priorFileNames,
    });
    if (!uploaded?.fileNames?.length) {
      throw new Error(
        "Upload did not return file names — note was not saved"
      );
    }
    fileNames = uploaded.fileNames;
    entryUuid = uploaded.entryUuid;
  } else if (!skipUpload && pageImages && pageImages.length === 0) {
    throw new Error(
      "No page images exported from the canvas. Write on the form and try again."
    );
  }

  if (
    !fileNames?.length &&
    ocrData == null &&
    reviewedData == null &&
    !prior.smartIpdFiles?.length
  ) {
    throw new Error("Nothing to save: no files or digitize data");
  }

  // Discharge summary is one clinical document. Add the handwritten file names
  // and template id onto it. Do not rebuild or clear the smart-summary sections.
  if (formKey === "dischargeSummary") {
    const saved = await saveWrittenDischargeSummary({
      patientId,
      admissionId,
      fileNames,
      entryUuid,
      prescoTemplateId,
      pageMetadata,
      ocrData,
      reviewedData,
      clearReviewed,
    });
    const when = entryDate ? new Date(entryDate) : new Date();
    const record = {
      id: saved.id,
      _id: saved.id,
      formKey: "dischargeSummary",
      patientId,
      admissionId: String(admissionId),
      entryDate: when.toISOString(),
      createdBy,
      smartIpdFiles: saved.data.smartIpdFiles,
      smartIpdUuid: saved.data.smartIpdUuid,
      ocrData: saved.data.ocrData ?? null,
      reviewedData: saved.data.reviewedData ?? null,
      prescoTemplateId: saved.data.prescoTemplateId || null,
      pageMetadata: saved.data.pageMetadata || null,
      canvasData: null,
      pageImages: [],
      contentVersion:
        (entry?.contentVersion || 0) + (pageImages?.length ? 1 : 0),
      digitization: {
        status: saved.data.reviewedData
          ? DIGITIZE_STATUS.DONE
          : DIGITIZE_STATUS.NONE,
        data: saved.data.reviewedData
          ? { __reviewed: true, __values: saved.data.reviewedData }
          : null,
        ocrPending: !!saved.data.ocrData && !saved.data.reviewedData,
      },
      raw: saved.data,
    };
    emit({ type: "saved", id: record.id, admissionId: record.admissionId });
    return record;
  }

  const when = entryDate
    ? new Date(entryDate)
    : prior.date
      ? new Date(prior.date)
      : new Date();

  const nextOcr =
    ocrData !== undefined
      ? ocrData
      : prior.ocrData !== undefined
        ? prior.ocrData
        : undefined;
  const nextReviewed = clearReviewed
    ? null
    : reviewedData !== undefined
      ? reviewedData
      : prior.reviewedData !== undefined
        ? prior.reviewedData
        : undefined;

  const isWriteFormNote =
    (fileNames && fileNames.length > 0) ||
    (Array.isArray(prior.smartIpdFiles) && prior.smartIpdFiles.length > 0);

  // Write Form: digitize/OCR values live only in ocrData / reviewedData.
  const typedCleared = isWriteFormNote ? { ...adapter.typedDefaults } : {};

  const data = {
    ...prior,
    ...typedCleared,
    date: when.toISOString(),
    time: when.toISOString(),
    timePeriod: timePeriod || prior.timePeriod || undefined,
    smartIpdFiles: fileNames.length ? fileNames : prior.smartIpdFiles || [],
    smartIpdUuid: entryUuid || prior.smartIpdUuid,
    prescoTemplateId:
      prescoTemplateId || prior.prescoTemplateId || undefined,
    ...(nextOcr !== undefined ? { ocrData: nextOcr } : {}),
    ...(nextReviewed !== undefined ? { reviewedData: nextReviewed } : {}),
    filledBy: createdBy?.name || entry?.filledBy || prior.filledBy,
  };

  // OT write save must include the typed required surgery details.
  // Date and start time follow the header pickers. End time, procedure, and
  // primary surgeon are entered on the write page.
  if (adapter.formKey === "otNotes") {
    const at = dayjs(when);
    data.surgeryDetails = {
      ...(data.surgeryDetails || {}),
      surgeryDate: at.format("D MMM YYYY"),
      surgeryStartTime: at.format("h:mm A"),
      surgeryEndTime: surgeryEndTime || data.surgeryDetails?.surgeryEndTime || "",
      procedureName:
        procedureName !== undefined && procedureName !== ""
          ? procedureName
          : data.surgeryDetails?.procedureName || "",
    };
    data.surgeryTeam = {
      ...(data.surgeryTeam || {}),
      primarySurgeon: Array.isArray(primarySurgeon)
        ? primarySurgeon
        : primarySurgeon
          ? [primarySurgeon]
          : data.surgeryTeam?.primarySurgeon || [],
    };
  }

  if (pageMetadata && typeof pageMetadata === "object") {
    data.pageMetadata = pageMetadata;
  } else if (prior.pageMetadata) {
    data.pageMetadata = prior.pageMetadata;
  }

  if (!data.smartIpdFiles?.length && prior.smartIpdFiles?.length) {
    data.smartIpdFiles = prior.smartIpdFiles;
  }

  LOG(`PUT /${adapter.formKey}`, {
    _id: noteId,
    smartIpdFiles: data.smartIpdFiles,
    pageMetadata: data.pageMetadata,
    hasOcr: !!data.ocrData,
    hasReviewed: !!data.reviewedData,
  });

  const result = await adapter.update({
    patientId,
    admissionId,
    _id: noteId,
    data,
  });

  const savedId =
    result?._id ||
    result?.data?._id ||
    result?.id ||
    noteId ||
    uuidv4();

  const record = {
    id: savedId,
    _id: savedId,
    formKey: adapter.formKey,
    patientId,
    admissionId: String(admissionId),
    entryDate: when.toISOString(),
    timePeriod: data.timePeriod,
    createdBy,
    smartIpdFiles: data.smartIpdFiles,
    smartIpdUuid: data.smartIpdUuid,
    ocrData: data.ocrData ?? null,
    reviewedData: data.reviewedData ?? null,
    prescoTemplateId: data.prescoTemplateId || null,
    pageMetadata: data.pageMetadata || null,
    canvasData: null,
    pageImages: [],
    contentVersion:
      (entry?.contentVersion || prior.contentVersion || 0) +
      (pageImages?.length ? 1 : 0),
    digitization: {
      status: data.reviewedData ? DIGITIZE_STATUS.DONE : DIGITIZE_STATUS.NONE,
      data: data.reviewedData
        ? { __reviewed: true, __values: data.reviewedData }
        : null,
      ocrPending: !!data.ocrData && !data.reviewedData,
    },
    raw: result,
  };

  emit({ type: "saved", id: record.id, admissionId: record.admissionId });
  return record;
};

/**
 * Digitize via Presco after hybrid template resolve; persist ocrData (clear reviewed).
 */
export const digitizeAndSaveOcr = async ({
  patientId,
  admissionId,
  entryId,
  fileNames,
  formKey = "progress",
  templateId: templateIdArg,
  entryMeta = {},
}) => {
  LOG("digitizeAndSaveOcr", { entryId, fileNames, templateIdArg, formKey });

  let templateId = templateIdArg;
  let template = null;
  if (templateId) {
    template = await resolvePrescoTemplateById(templateId, formKey);
  }
  if (!template) {
    template = await resolvePrescoTemplate(formKey);
    templateId = template?.id || templateId || null;
  }
  if (!templateId) {
    const err = new Error(
      "No Presco template published for this form. Digitize is unavailable until Form Studio publishes one for your clinic (or use Snap Rx)."
    );
    err.code = "NO_PRESCO_TEMPLATE";
    throw err;
  }

  const formJson =
    template?.formJson &&
    typeof template.formJson === "object" &&
    Array.isArray(template.formJson.sections)
      ? template.formJson
      : null;

  const digi = await digitizePrescoPages({ templateId, fileNames });
  const ocrData = digi?.values ?? digi?.data?.values ?? digi;

  const hasValues =
    ocrData &&
    typeof ocrData === "object" &&
    Object.keys(ocrData).length > 0;

  if (!hasValues) {
    LOG("digitize returned empty values — keeping previous ocrData if any");
    return { ocrData: null, templateId, template, formJson, digi, empty: true };
  }

  const record = await saveTabRxEntry({
    ...entryMeta,
    id: entryId,
    patientId,
    admissionId,
    formKey,
    smartIpdFiles: fileNames,
    skipUpload: true,
    ocrData,
    clearReviewed: true,
    applyOcrToTyped: false,
    prescoTemplateId: templateId,
  });

  return {
    ocrData,
    templateId,
    template,
    formJson,
    digi,
    record,
    empty: false,
  };
};

/**
 * Persist doctor-confirmed digitize values as reviewedData only (not typed modules).
 */
export const saveReviewedProgressNote = async ({
  patientId,
  admissionId,
  entryId,
  reviewedValues,
  formKey = "progress",
  entryMeta = {},
}) => {
  return saveTabRxEntry({
    ...entryMeta,
    id: entryId,
    patientId,
    admissionId,
    formKey,
    skipUpload: true,
    reviewedData: reviewedValues,
  });
};

export const patchTabRxEntry = async () => null;

export const deleteTabRxEntry = async (id) => {
  LOG("deleteTabRxEntry — TODO soft-delete", { id });
  emit({ type: "deleted", id });
};

export const isDigitizationStale = (entry) =>
  entry?.digitization?.status === DIGITIZE_STATUS.DONE &&
  (entry.digitization.digitizedVersion ?? 0) < (entry.contentVersion ?? 0);
