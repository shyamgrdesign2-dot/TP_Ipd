// Digitize a Tab Rx entry through the existing IPD Snap Rx pipeline:
// fresh upload token -> upload the flattened pages -> /ai/smart-rx?schemaKey=<form>.
//
// A fresh token (session) per run matters: the digitize call reads every file in the
// token's session, so reusing one would mix in pages from an older run.
//
// Runs detached from the editor: the doctor can save and leave, and the entry's
// status flips from "processing" to "done" / "failed" in the store when it finishes.
import IPDSnapRxDigitization from "../../../../api/services/ipd/IPDSnapRxDigitization";
import { DIGITIZE_STATUS, TAB_RX_FORMS } from "../constants";
import { getTabRxEntry, patchTabRxEntry } from "../store/tabRxStore";
import { buildInitialValues, isFormEmpty } from "../review/reviewSchemas";
import { DISCHARGE_FORM_SCHEMA } from "../review/dischargeFormSchema";
import { fillFromPages } from "../../../formStudio/services/formAiClient";

const inFlight = new Map();

export const isDigitizing = (entryId) => inFlight.has(entryId);

const toErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  "Digitization failed";

// Runs the AI on page images and returns the digitized data. Persists nothing:
// the editor keeps the result as a draft until the doctor saves.
//
// Discharge Summary: the backend smart-rx (DISCHARGED_SUMMARY) first; if it fails
// or reads nothing, the local form AI proxy reads the pages against the discharge
// FormSchema. Its answer is returned as { __formStudioValues } (read by
// readDischargeData).
// Hosted demo build (REACT_APP_DEMO): no backend. A short wait stands in for the
// AI, and the empty result makes the review page fill the form with sample data.
const IS_DEMO = process.env.REACT_APP_DEMO === "true";

export const requestDigitization = async (args) => {
  if (IS_DEMO) {
    if (!(args?.pages || []).some(Boolean)) throw new Error("Nothing written yet to digitize");
    await new Promise((resolve) => setTimeout(resolve, 2200));
    return {};
  }
  if (args?.formKey !== "dischargeSummary") return requestSmartRx(args);
  let backendError = null;
  try {
    const data = await requestSmartRx(args);
    if (!isFormEmpty("dischargeSummary", buildInitialValues("dischargeSummary", data))) return data;
  } catch (e) {
    backendError = e;
  }
  try {
    const files = (args.pages || []).filter(Boolean).map(
      (blob, index) =>
        new File([blob], `discharge-page-${index + 1}.jpeg`, { type: blob.type || "image/jpeg" })
    );
    const { values } = await fillFromPages({ schema: DISCHARGE_FORM_SCHEMA, files });
    return { __formStudioValues: values || {} };
  } catch (e) {
    throw backendError || e;
  }
};

const requestSmartRx = async ({ patientId, admissionId, formKey, pages }) => {
  const images = (pages || []).filter(Boolean);
  if (!images.length) throw new Error("Nothing written yet to digitize");
  const schemaKey = TAB_RX_FORMS[formKey]?.schemaKey || "ASSESSMENTS";

  const tokenRes = await IPDSnapRxDigitization.generateFileUploadToken({
    patientId,
    admissionId,
    schemaKey,
  });
  const fileUploadToken = tokenRes?.token;
  if (!fileUploadToken) throw new Error("Could not start a digitization session");

  const files = images.map(
    (blob, index) =>
      new File([blob], `tabrx-${formKey}-page-${index + 1}.jpeg`, {
        type: blob.type || "image/jpeg",
      })
  );
  const uploadRes = await IPDSnapRxDigitization.uploadSnapRxFiles({
    files,
    fileUploadToken,
    schemaKey,
  });
  if (!uploadRes?.uploaded_files?.length) {
    throw new Error(uploadRes?.error || "Upload failed");
  }

  const res = await IPDSnapRxDigitization.digitize({
    schemaKey,
    data: { previousOutput: {} },
    fileUploadToken,
  });
  const data = res?.data?.rxDigitizationHistory?.[0]?.response || null;
  if (!data) throw new Error("No data could be read from the handwriting");
  return data;
};

export const describeDigitizeError = (error) => toErrorMessage(error);

// Background digitization of a saved entry (auto-digitize on save). Persists the result.
const run = async (entryId) => {
  const entry = await getTabRxEntry(entryId);
  if (!entry) throw new Error("Entry not found");
  const pages = (entry.pageImages || []).filter(Boolean);
  if (!pages.length) throw new Error("Nothing written yet to digitize");

  const versionAtStart = entry.contentVersion ?? 0;

  await patchTabRxEntry(entryId, (current) => ({
    digitization: {
      ...current.digitization,
      status: DIGITIZE_STATUS.PROCESSING,
      startedAt: new Date().toISOString(),
      error: null,
    },
  }));

  try {
    const data = await requestDigitization({
      patientId: entry.patientId,
      admissionId: entry.admissionId,
      formKey: entry.formKey,
      pages,
    });

    return patchTabRxEntry(entryId, (current) => ({
      digitization: {
        status: DIGITIZE_STATUS.DONE,
        data,
        digitizedAt: new Date().toISOString(),
        digitizedVersion: versionAtStart,
        pageCount: pages.length,
        error: null,
      },
    }));
  } catch (error) {
    await patchTabRxEntry(entryId, (current) => ({
      digitization: {
        ...current.digitization,
        // Keep the last good result visible if a re-digitize fails.
        status: current.digitization?.data ? DIGITIZE_STATUS.DONE : DIGITIZE_STATUS.FAILED,
        error: toErrorMessage(error),
        failedAt: new Date().toISOString(),
      },
    }));
    throw error;
  }
};

export const digitizeTabRxEntry = (entryId) => {
  if (inFlight.has(entryId)) return inFlight.get(entryId);
  const promise = run(entryId).finally(() => inFlight.delete(entryId));
  inFlight.set(entryId, promise);
  return promise;
};

// Per-doctor auto-digitize preference (off by default).
// Letterhead / template per form and per doctor: a doctor may write Consultant Notes
// on the standard template and Progress Notes on a custom one. Kept locally for the
// prototype; the backend can own this later (same key: doctor + form).
const templateKey = (doctorId, formKey) => `ipdTabFormTemplate_${doctorId || "default"}_${formKey}`;

export const getFormTemplatePref = (doctorId, formKey) => {
  try {
    return localStorage.getItem(templateKey(doctorId, formKey)) || null;
  } catch (e) {
    return null;
  }
};

export const setFormTemplatePref = (doctorId, formKey, templateId) => {
  try {
    if (templateId) localStorage.setItem(templateKey(doctorId, formKey), templateId);
  } catch (e) {
    // Preference is a convenience; ignore storage failures.
  }
};
