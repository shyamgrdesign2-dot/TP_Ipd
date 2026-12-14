// Print / download helpers for Tab Form entries.

import dayjs from "dayjs";
import { jsPDF } from "jspdf";
import { toTypedBody } from "../services/prescoToProgressNote";
import { getFormAdapter, isWrittenNoteRow } from "../services/formAdapters";
import { getPrescoFileUrl } from "../services/prescoApi";
import { unwrapRowToTabRx } from "../services/writtenEntriesApi";
import { TAB_RX_FORMS } from "../constants";
import { loadDisplayMeta } from "./digitizedDisplay";
import {
  downloadDocument,
  printDocument,
} from "../../dischargeSummary/utils/helper";

export const TYPED_OUTPUT_MODULE = {
  progress: "progressNotes",
  assessment: "assessments",
  // printDownload settings key is "consultationNotes" (not consultantNotes).
  consultantNotes: "consultationNotes",
  otNotes: "otNotes",
  crossReferral: "crossReferral",
  dischargeSummary: "dischargeSummary",
};

/** printModule documentType → Write Form formKey */
export const FORM_KEY_BY_DOC_TYPE = {
  progressNotes: "progress",
  consultationNotes: "consultantNotes",
  otNotes: "otNotes",
  assessments: "assessment",
  crossReferral: "crossReferral",
};

const bagKeyFor = (formKey) => getFormAdapter(formKey).bagKey;

const isDirectUrl = (v) =>
  typeof v === "string" &&
  (v.startsWith("http://") ||
    v.startsWith("https://") ||
    v.startsWith("data:") ||
    v.startsWith("blob:"));

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });

/**
 * react-pdf's <Image> often hangs forever on remote https URLs (CORS / auth).
 * Convert to a data: URL first so PDF generation never blocks the page.
 */
export const urlToDataUrl = async (src, timeoutMs = 30000) => {
  if (!src || typeof src !== "string") return null;
  if (src.startsWith("data:")) return src;

  const work = (async () => {
    const res = await fetch(src, { mode: "cors", credentials: "omit" });
    if (!res.ok) {
      throw new Error(`Image fetch failed (${res.status})`);
    }
    const blob = await res.blob();
    if (!blob?.size) throw new Error("Empty image blob");
    return blobToDataUrl(blob);
  })();

  let timer;
  try {
    return await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Timed out loading handwritten page image")),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/** Signed / direct URLs only — no data-URL conversion (safe for HTML <img> print). */
export const resolveSmartIpdPageUrls = async (fileNames = []) => {
  const names = (Array.isArray(fileNames) ? fileNames : []).filter(Boolean);
  return Promise.all(
    names.map(async (name) => {
      if (isDirectUrl(name)) return name;
      try {
        return await getPrescoFileUrl(name);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.warn("[tabRxExport] file-url failed", name, e);
        return null;
      }
    })
  );
};

/**
 * Walk print payload and convert any writtenPageUrls to data: URLs.
 * Needed when cards pass already-resolved https/blob URLs into printModule.
 */
export const hydrateWrittenImagesForPdf = async (node, stack) => {
  if (!node || typeof node !== "object") return node;
  const active = stack || new WeakSet();
  // Only the objects currently being walked count. A back-edge is dropped so
  // a circular note cannot recurse forever; a shared object later on is copied.
  if (active.has(node)) return undefined;
  active.add(node);

  try {
    if (Array.isArray(node)) {
      return await Promise.all(
        node.map((item) => hydrateWrittenImagesForPdf(item, active))
      );
    }

    const out = { ...node };
    if (Array.isArray(out.writtenPageUrls) && out.writtenPageUrls.length) {
      const converted = await Promise.all(
        out.writtenPageUrls.map(async (url) => {
          if (!url) return null;
          if (typeof url === "string" && url.startsWith("data:")) return url;
          try {
            return await urlToDataUrl(url);
          } catch (e) {
            // eslint-disable-next-line no-console
            console.warn("[tabRxExport] hydrate written image failed", e);
            return null;
          }
        })
      );
      out.writtenPageUrls = converted.filter(Boolean);
    }

    await Promise.all(
      Object.keys(out).map(async (key) => {
        if (key === "writtenPageUrls") return;
        const val = out[key];
        if (val && typeof val === "object") {
          out[key] = await hydrateWrittenImagesForPdf(val, active);
        }
      })
    );

    return out;
  } finally {
    active.delete(node);
  }
};

/** Digital tab print item from reviewed digitize values. */
export const toTypedOutputItem = (entry) => {
  const reviewed =
    entry?.reviewedData ||
    entry?.digitization?.data?.__values ||
    null;
  if (!reviewed) return null;
  const formKey = entry?.formKey || "progress";
  const bagKey = bagKeyFor(formKey);
  const priorBag = entry?.[bagKey] || entry?.raw?.[bagKey] || {};
  const typed =
    formKey === "progress"
      ? toTypedBody("progress", reviewed, {})
      : formKey === "assessment" || reviewed?.root || reviewed?.vitals
        ? toTypedBody(formKey, reviewed, {})
        : reviewed;
  // Keep every reviewed section. Typed print only knows a fixed set of keys,
  // so a digitized medicine, fluid balance, or custom field would otherwise drop.
  if (reviewed && typeof reviewed === "object") {
    Object.entries(reviewed).forEach(([key, value]) => {
      if (key === "root") return;
      if (key === "vitals" && typed.vitals && Object.keys(typed.vitals).length) return;
      const current = typed[key];
      const emptyObject =
        current &&
        typeof current === "object" &&
        !Array.isArray(current) &&
        Object.keys(current).length === 0;
      if (current == null || current === "" || emptyObject) typed[key] = value;
    });
  }
  const filled = (base, over) => {
    const next = { ...(base || {}) };
    Object.entries(over || {}).forEach(([key, value]) => {
      if (value == null || value === "" || (Array.isArray(value) && value.length === 0)) return;
      next[key] = value;
    });
    return next;
  };
  const surgeryDetails = filled(priorBag.surgeryDetails, typed?.surgeryDetails);
  const surgeryTeam = filled(priorBag.surgeryTeam, typed?.surgeryTeam);
  return {
    _id: entry.id || entry._id,
    createdByName: entry.createdBy?.name || entry.createdByName,
    createdByRole: entry.createdBy?.role || entry.createdByRole,
    createdAt: entry.createdAt || entry.entryDate,
    [bagKey]: {
      ...typed,
      date: typed?.date ? typed.date : entry.entryDate,
      time: typed?.time ? typed.time : entry.entryDate,
      period: entry.timePeriod,
      prescoTemplateId: entry?.prescoTemplateId || undefined,
      isDigitized: true,
      ...(formKey === "otNotes"
        ? {
            isDigitized: true,
            ...(Object.keys(surgeryDetails).length ? { surgeryDetails } : {}),
            ...(Object.keys(surgeryTeam).length ? { surgeryTeam } : {}),
          }
        : {}),
    },
  };
};

/** Written tab print item — handwritten page images under date / Filled By. */
export const toWrittenOutputItem = (entry, pageUrls = []) => {
  const urls = (pageUrls || []).filter(Boolean);
  if (!urls.length) return null;
  const formKey = entry?.formKey || "progress";
  const bagKey = bagKeyFor(formKey);
  const priorBag = entry?.[bagKey] || entry?.raw?.[bagKey] || {};
  return {
    _id: entry.id || entry._id,
    createdByName: entry.createdBy?.name || entry.createdByName,
    createdByRole: entry.createdBy?.role || entry.createdByRole,
    [bagKey]: {
      date: entry.entryDate,
      time: entry.entryDate,
      period: entry.timePeriod,
      isWritten: true,
      writtenPageUrls: urls,
      ...(formKey === "otNotes" && priorBag.surgeryDetails
        ? { surgeryDetails: priorBag.surgeryDetails }
        : {}),
      ...(formKey === "otNotes" && priorBag.surgeryTeam
        ? { surgeryTeam: priorBag.surgeryTeam }
        : {}),
    },
  };
};

const isAlreadyWrittenPrintItem = (row, bagKey) => {
  const bag = row?.[bagKey];
  return (
    !!bag?.isWritten &&
    Array.isArray(bag.writtenPageUrls) &&
    bag.writtenPageUrls.some(Boolean)
  );
};

/**
 * Map raw API note rows into printModule / downloadModule payloads.
 * Digitized → typed body; written-only → page images; plain typed → pass through.
 * One output item per input id (no written + digital double).
 *
 * @param {"auto"|"written"|"digital"} [options.mode]
 *   auto    — digitized → typed; else handwritten pages; else typed pass-through
 *   written — only handwritten page images (skip undigitized typed)
 *   digital — only typed / digitized (skip pure handwritten)
 */
export const mapNotesForPrint = async (
  rows = [],
  formKey = "progress",
  options = {}
) => {
  const mode = options?.mode === "written" || options?.mode === "digital"
    ? options.mode
    : "auto";
  const list = Array.isArray(rows) ? rows.filter(Boolean) : rows ? [rows] : [];
  const bagKey = bagKeyFor(formKey);
  const out = [];

  for (const row of list) {
    if (isAlreadyWrittenPrintItem(row, bagKey)) {
      if (mode === "digital") continue;
      out.push(row);
      continue;
    }

    // Timeline cards may wrap the API row; prefer the raw document.
    const source = row?.raw && typeof row.raw === "object" ? row.raw : row;

    if (isAlreadyWrittenPrintItem(source, bagKey)) {
      if (mode === "digital") continue;
      out.push(source);
      continue;
    }

    const needsUnwrap =
      isWrittenNoteRow(source, bagKey) ||
      !!(source?.reviewedData || source?.[bagKey]?.reviewedData);

    if (!needsUnwrap) {
      // Classic typed note — renderer already understands this shape.
      if (mode === "written") continue;
      out.push(source);
      continue;
    }

    const entry =
      source?.formKey && Array.isArray(source?.smartIpdFiles)
        ? source
        : unwrapRowToTabRx(source, formKey);

    if (!entry) {
      if (mode === "written") continue;
      out.push(source);
      continue;
    }

    const reviewed =
      entry.reviewedData ||
      entry.digitization?.data?.__values ||
      null;
    const files = entry.smartIpdFiles || [];

    if (mode === "written") {
      if (!files.length) continue;
      const urls = await resolveSmartIpdPageUrls(files);
      const written = toWrittenOutputItem(
        { ...entry, formKey: entry.formKey || formKey },
        urls
      );
      if (written) out.push(written);
      continue;
    }

    if (mode === "digital") {
      if (reviewed) {
        const typed = toTypedOutputItem({
          ...entry,
          formKey: entry.formKey || formKey,
          reviewedData: reviewed,
        });
        if (typed) out.push(typed);
      }
      // Pure handwritten (not digitized) is excluded from Digital.
      continue;
    }

    // Prefer digitized content when present (date/page print of a digitized note).
    if (reviewed) {
      const typed = toTypedOutputItem({
        ...entry,
        formKey: entry.formKey || formKey,
        reviewedData: reviewed,
      });
      if (typed) {
        out.push(typed);
        continue;
      }
    }

    if (files.length) {
      const urls = await resolveSmartIpdPageUrls(files);
      const written = toWrittenOutputItem(
        { ...entry, formKey: entry.formKey || formKey },
        urls
      );
      if (written) {
        out.push(written);
        continue;
      }
    }

    out.push(source);
  }

  return Promise.all(
    out.map(async (item) => {
      const bag = item?.[bagKey];
      if (!bag || typeof bag !== "object" || bag.displayMeta) return item;
      if (!bag.isDigitized && !bag.prescoTemplateId) return item;
      try {
        bag.displayMeta = await loadDisplayMeta(formKey, bag.prescoTemplateId);
      } catch (error) {
        console.warn("[tabRxExport] display meta failed", error);
      }
      return item;
    })
  );
};

/** True when any row has handwritten pages (smartIpdFiles). */
export const hasWrittenNotes = (rows = [], formKey = "progress") => {
  const list = Array.isArray(rows) ? rows : rows ? [rows] : [];
  const bagKey = bagKeyFor(formKey);
  return list.some((row) => {
    const source = row?.raw && typeof row.raw === "object" ? row.raw : row;
    return (
      isAlreadyWrittenPrintItem(source, bagKey) ||
      isWrittenNoteRow(source, bagKey)
    );
  });
};

const noteSource = (row) => {
  if (!row || typeof row !== "object") return null;
  if (row.raw && typeof row.raw === "object") return row.raw;
  if (row.tabRxEntry && typeof row.tabRxEntry === "object") return row.tabRxEntry;
  if (row.originalEntry && typeof row.originalEntry === "object") return row.originalEntry;
  return row;
};

const reviewedValues = (obj) => {
  if (!obj || typeof obj !== "object") return null;
  if (obj.digitization?.data?.__reviewed && obj.digitization.data.__values) {
    return obj.digitization.data.__values;
  }
  return obj.reviewedData || null;
};

const hasReviewValues = (value) =>
  !!value && typeof value === "object" && Object.keys(value).length > 0;

/**
 * True when Digital print has something to include: a typed note, or a
 * handwritten note that has been digitized and saved.
 */
export const hasDigitalNotes = (rows = [], formKey = "progress") => {
  const list = Array.isArray(rows) ? rows : rows ? [rows] : [];
  const bagKey = bagKeyFor(formKey);
  return list.some((row) => {
    const source = noteSource(row);
    if (!source) return false;
    const bag = source[bagKey];
    if (
      hasReviewValues(reviewedValues(source)) ||
      hasReviewValues(reviewedValues(bag))
    ) {
      return true;
    }
    return !(
      isWrittenNoteRow(source, bagKey) ||
      isAlreadyWrittenPrintItem(source, bagKey)
    );
  });
};

/**
 * Collect handwritten entries only. Typed / non-image notes are skipped.
 * Each item: { entry, pageUrls?: string[], fileNames?: string[] }
 */
export const collectWrittenEntries = (rows = [], formKey = "progress") => {
  const list = Array.isArray(rows) ? rows.filter(Boolean) : rows ? [rows] : [];
  const bagKey = bagKeyFor(formKey);
  const out = [];

  for (const row of list) {
    const source = row?.raw && typeof row.raw === "object" ? row.raw : row;
    if (!source || typeof source !== "object") continue;

    // Already-mapped print item with page URLs.
    if (isAlreadyWrittenPrintItem(source, bagKey)) {
      out.push({
        entry: {
          formKey,
          entryDate: source[bagKey]?.date || source.entryDate,
          createdBy: {
            name: source.createdByName || source.createdBy?.name,
          },
        },
        pageUrls: (source[bagKey].writtenPageUrls || []).filter(Boolean),
      });
      continue;
    }

    // Pure typed note — ignore for Written print.
    if (!isWrittenNoteRow(source, bagKey)) continue;

    const entry =
      source?.formKey && Array.isArray(source?.smartIpdFiles)
        ? source
        : unwrapRowToTabRx(source, formKey);

    if (!entry) continue;

    const fileNames = (entry.smartIpdFiles || []).filter(Boolean);
    const existingUrls = (
      entry.pageUrls ||
      entry.pageImages ||
      []
    ).filter((u) => typeof u === "string" && u);

    if (!fileNames.length && !existingUrls.length) continue;

    out.push({
      entry: { ...entry, formKey: entry.formKey || formKey },
      fileNames,
      pageUrls: existingUrls.length ? existingUrls : undefined,
    });
  }

  return out;
};

/** Resolve page image URLs for collected written entries (signed https). */
const resolveCollectedPageUrls = async (collected = []) => {
  const pages = [];
  for (const item of collected) {
    let urls = (item.pageUrls || []).filter(Boolean);
    if (!urls.length && item.fileNames?.length) {
      urls = (await resolveSmartIpdPageUrls(item.fileNames)).filter(Boolean);
    }
    urls.forEach((src) => {
      if (src) pages.push({ src, entry: item.entry });
    });
  }
  return pages;
};

const entryWhen = (entry) => {
  const d = dayjs(entry?.entryDate || entry?.createdAt);
  return d.isValid() ? d.format("DD MMM YYYY, hh:mm A") : "";
};

const loadImageForPdf = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(
      () => reject(new Error("Image load timed out")),
      20000
    );
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Image load failed"));
    };
    img.src = src;
  });

const buildWrittenNotesPdf = async (rows, formKey, patientDetails) => {
  const collected = collectWrittenEntries(rows, formKey);
  const pages = await resolveCollectedPageUrls(collected);
  if (!pages.length) {
    throw new Error("There are no handwritten pages to print.");
  }

  const form = TAB_RX_FORMS[formKey] || TAB_RX_FORMS.progress;
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const headerH = 12;

  for (let i = 0; i < pages.length; i += 1) {
    if (i > 0) pdf.addPage();
    const { src, entry } = pages[i];
    const when = entryWhen(entry);
    pdf.setFontSize(10);
    pdf.text(
      `${form.entryLabel || "Progress Note"}${when ? ` · ${when}` : ""}`,
      margin,
      margin + 4
    );

    try {
      const dataUrl = src.startsWith("data:")
        ? src
        : await urlToDataUrl(src, 20000);
      if (!dataUrl) throw new Error("No image data");
      const img = await loadImageForPdf(dataUrl);
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2 - headerH;
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      pdf.addImage(
        dataUrl,
        "JPEG",
        margin + (maxW - w) / 2,
        margin + headerH,
        w,
        h
      );
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn("[tabRxExport] skip page for download", e);
      pdf.setFontSize(12);
      pdf.text("Could not load this handwritten page.", margin, margin + 20);
    }
  }

  return pdf.output("blob");
};

/**
 * Handwritten pages as a PDF, then the same print path as typed notes.
 * The tablet app gets the native print bridge. Android tablets and iPad
 * open the PDF. Desktop keeps the hidden-frame print dialog.
 */
export const printWrittenNotes = async (
  rows = [],
  formKey = "progress",
  patientDetails = null
) => {
  const blob = await buildWrittenNotesPdf(rows, formKey, patientDetails);
  await printDocument(blob);
  return true;
};

/**
 * Download handwritten pages through the same download path as typed notes.
 */
export const downloadWrittenNotes = async (
  rows = [],
  formKey = "progress",
  patientDetails = null
) => {
  const blob = await buildWrittenNotesPdf(rows, formKey, patientDetails);
  const url = URL.createObjectURL(blob);
  try {
    await downloadDocument(
      url,
      blob,
      patientDetails,
      TYPED_OUTPUT_MODULE[formKey] || "progressNotes"
    );
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return true;
};

export const printTabRxEntry = async (entry, { patientDetails } = {}) =>
  printWrittenNotes([entry], entry?.formKey || "progress", patientDetails);

export const downloadTabRxEntryPdf = async (entry, { patientDetails } = {}) =>
  downloadWrittenNotes([entry], entry?.formKey || "progress", patientDetails);

export const printTabRxEntries = async (
  entries,
  { formKey, patientDetails } = {}
) => printWrittenNotes(entries, formKey || "progress", patientDetails);

export const downloadTabRxEntries = async (
  entries,
  { formKey, patientDetails } = {}
) => downloadWrittenNotes(entries, formKey || "progress", patientDetails);
