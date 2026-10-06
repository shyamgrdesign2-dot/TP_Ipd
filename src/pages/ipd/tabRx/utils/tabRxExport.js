import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import dayjs from "dayjs";
import { jsPDF } from "jspdf";
import DigitizedContent from "../components/DigitizedContent";
import { TAB_RX_FORMS } from "../constants";
import { isReviewedData } from "../review/reviewSchemas";
import toast from "../components/tabRxToast";
import { PAGE_SIZES, pageSizeMm } from "../canvas/utils/constants";

// Review bookkeeping (__reviewed, __values) is not part of the printed form.
const withoutMeta = (data) =>
  Object.fromEntries(Object.entries(data || {}).filter(([k]) => !k.startsWith("__")));

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

// ---- Page sizes ------------------------------------------------------------------
// Each handwritten page prints on paper of its own size and orientation. Blank pages
// carry their paper size; letterhead pages their ratio (canvasData.pagesMetadata).
// Entries saved before sizes were stored fall back to the image's own ratio.

const loadImageSize = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth && img.naturalHeight ? { w: img.naturalWidth, h: img.naturalHeight } : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });

// Paper (mm, [width, height]) for a page ratio (height / width): a standard size when
// the ratio matches one (A-series pages share one ratio, so A4), else A4 width.
const paperForAspect = (aspect) => {
  if (!Number.isFinite(aspect) || aspect <= 0) return [210, 297];
  const landscape = aspect < 1;
  const candidates = ["A4", "Letter"].map((key) => pageSizeMm({ key, orientation: landscape ? "landscape" : "portrait" }));
  const match = candidates.find(([w, h]) => Math.abs(h / w - aspect) / aspect < 0.02);
  if (match) return match;
  return landscape ? [297, 297 * aspect] : [210, 210 * aspect];
};

// The canvas pages that were flattened into entry.pageImages, in order: only pages
// with ink are stored (same rule as the editor's save).
const inkedPagesMeta = (entry) => {
  const pages = entry?.canvasData?.pagesMetadata || [];
  const strokes = entry?.canvasData?.strokesByPage || {};
  return pages.filter((p) => (strokes[p?.id] || []).length > 0);
};

// [{ w, h }] in mm, one per image.
const pageFormatsFor = async (entry, images) => {
  const metas = inkedPagesMeta(entry);
  const aligned = metas.length === images.length;
  return Promise.all(
    images.map(async (src, i) => {
      const meta = aligned ? metas[i] : null;
      if (meta?.type === "blank" && !meta.customImage && meta.pageSize && PAGE_SIZES.some((s) => s.key === meta.pageSize.key)) {
        const [w, h] = pageSizeMm(meta.pageSize);
        return { w, h };
      }
      let aspect = Number(meta?.aspect);
      if (!Number.isFinite(aspect) || aspect <= 0) {
        const size = await loadImageSize(src);
        aspect = size ? size.h / size.w : 297 / 210;
      }
      const [w, h] = paperForAspect(aspect);
      return { w, h };
    })
  );
};

const escapeHtml = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const formatEntryWhen = (entry) => {
  const d = dayjs(entry?.entryDate || entry?.createdAt);
  return {
    date: d.format("DD MMM YYYY"),
    time: d.format("hh:mm A"),
  };
};

const patientLine = (patientDetails) => {
  const d = patientDetails?.details || {};
  return [d.name, d.gender, d.age ? `${d.age}y` : null, patientDetails?.admissionId ? `Admission ${patientDetails.admissionId}` : null]
    .filter(Boolean)
    .join(" · ");
};

const PRINT_STYLES = `
  @page { size: A4; margin: 10mm; }
  body { font-family: Poppins, Arial, sans-serif; color: #454551; margin: 0; }
  .hdr { font-size: 12px; margin-bottom: 8px; display: flex; justify-content: space-between; gap: 12px; }
  .hdr strong { font-size: 14px; color: #171725; }
  .page { page-break-after: always; text-align: center; }
  .page img { max-width: 100%; max-height: 260mm; border: 1px solid #eaecf0; }
  .page img.fit { max-height: none; }
  .dg { font-size: 12px; }
  .dg h3 { font-size: 14px; margin: 0 0 8px; }
  .tabrx-dg-section { margin-bottom: 10px; }
  .tabrx-dg-section-title { font-size: 13px; margin: 0 0 4px; color: #581c87; }
  .tabrx-dg-label, .tabrx-dg-group-title { font-weight: 600; margin-top: 4px; }
  .tabrx-dg-text, .tabrx-dg-inline { margin: 2px 0; white-space: pre-wrap; }
  .tabrx-dg-list { margin: 2px 0; padding-left: 18px; }
  .typed { font-size: 12px; white-space: pre-wrap; margin-top: 10px; }
`;

// Who wrote the entry, for the page header: "By Dr X".
const authorLine = (entry) => (entry?.createdBy?.name ? `By ${entry.createdBy.name}` : "");

// Named @page rules so each printed sheet takes its page's size and orientation
// (browsers without named pages print on the default sheet, image still fitted).
const pageSizeCss = (formats) =>
  formats
    .map(
      ({ w, h }, i) =>
        `@page p${i} { size: ${w.toFixed(1)}mm ${h.toFixed(1)}mm; margin: 10mm; } .page.p${i} { page: p${i}; }`
    )
    .join("\n");

// Every handwritten page carries its own header (form, patient, date and time,
// author, page n of N), so a printed sheet always says which note it belongs to.
// `formats` ([{ w, h }] mm) and `offset` (index of the first page in the document)
// give each page its own sheet size.
const pagesHtml = (entry, images, patientDetails, formats = null, offset = 0) => {
  const form = TAB_RX_FORMS[entry.formKey];
  const { date, time } = formatEntryWhen(entry);
  const left = [form?.entryLabel || "", patientLine(patientDetails)].filter(Boolean);
  return images
    .map((src, i) => {
      const right = [`${date}, ${time}`, authorLine(entry), `Page ${i + 1} of ${images.length}`].filter(Boolean);
      const fmt = formats?.[i];
      // Sheet height less the margins and the header line.
      const img = fmt
        ? `<img class="fit" src="${src}" style="max-height:${Math.max(40, fmt.h - 30).toFixed(1)}mm" />`
        : `<img src="${src}" />`;
      return `<div class="page${fmt ? ` p${offset + i}` : ""}"><div class="hdr"><span><strong>${escapeHtml(left[0] || "")}</strong>${
        left[1] ? ` · ${escapeHtml(left[1])}` : ""
      }</span><span>${escapeHtml(right.join(" · "))}</span></div>${img}</div>`;
    })
    .join("");
};

// Prints an HTML document through a hidden iframe. The iframe stays until the
// print dialog is done (afterprint), with a long fallback for browsers that do not
// fire it, so the dialog is never cancelled or blanked by an early removal.
const printHtml = async (title, body, extraCss = "") => {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>${PRINT_STYLES}${extraCss}</style></head><body>${body}</body></html>`;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  const doc = win.document;
  doc.open();
  doc.write(html);
  doc.close();
  await Promise.all(
    [...doc.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; })))
  );
  let removed = false;
  const cleanup = () => {
    if (removed) return;
    removed = true;
    iframe.remove();
  };
  win.addEventListener("afterprint", () => setTimeout(cleanup, 500));
  setTimeout(cleanup, 120000);
  win.focus();
  win.print();
};

// Header for a digitized-only print: form, patient, date, author and who digitized it.
const digitizedHeaderHtml = (entry, patientDetails) => {
  const form = TAB_RX_FORMS[entry.formKey];
  const { date, time } = formatEntryWhen(entry);
  const reviewer = entry.digitization?.reviewedBy?.name;
  const right = [
    `${date}, ${time}`,
    authorLine(entry),
    reviewer && reviewer !== entry.createdBy?.name ? `Digitized by ${reviewer}` : "",
  ].filter(Boolean);
  const patient = patientLine(patientDetails);
  return `<div class="hdr"><span><strong>${escapeHtml(form?.entryLabel || "")}</strong>${
    patient ? ` · ${escapeHtml(patient)}` : ""
  }</span><span>${escapeHtml(right.join(" · "))}</span></div>`;
};

// Prints handwritten pages (one per sheet) followed by the digitized text, if any.
// includePages false prints only the digitized form (with its own header).
export const printTabRxEntry = async (
  entry,
  { patientDetails, includeDigitized = true, includePages = true } = {}
) => {
  const form = TAB_RX_FORMS[entry.formKey];
  const images = includePages
    ? await Promise.all((entry.pageImages || []).filter(Boolean).map(blobToDataUrl))
    : [];
  const digitized =
    includeDigitized && isReviewedData(entry.digitization?.data)
      ? renderToStaticMarkup(<DigitizedContent data={withoutMeta(entry.digitization.data)} />)
      : "";
  const formats = includePages ? await pageFormatsFor(entry, images) : [];
  const body = includePages
    ? `${pagesHtml(entry, images, patientDetails, formats)}
${entry.typedNotes ? `<div class="typed"><h3>Typed notes</h3>${escapeHtml(entry.typedNotes)}</div>` : ""}
${digitized ? `<div class="dg"><h3>Digitized form</h3>${digitized}</div>` : ""}`
    : `${digitizedHeaderHtml(entry, patientDetails)}<div class="dg">${digitized}</div>`;
  await printHtml(form?.entryLabel || "Form", body, includePages ? pageSizeCss(formats) : "");
};

// The typed print modules (printModule / downloadModule) per form.
export const TYPED_OUTPUT_MODULE = {
  progress: "progressNotes",
  consultantNotes: "consultationNotes",
  otNotes: "otNotes",
  crossReferral: "crossReferral",
};

// A written entry saved from the review page, in the shape the typed print modules
// read (the same mapping the Digital tab renders and the page-level Digital print uses).
export const toTypedOutputItem = (entry) => {
  const { __reviewed, __values, ...data } = entry?.digitization?.data || {};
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
  const nested = (key) => (data[key] && typeof data[key] === "object" ? data[key] : data);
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

// ---- PDF -------------------------------------------------------------------------
const PDF_HEADER_H = 10; // mm reserved at the top of each PDF page for the header
const PDF_MARGIN = 6; // mm

const pdfOrientation = ({ w, h }) => (w > h ? "landscape" : "portrait");

// A PDF whose first page has the given size (mm).
const newPdf = (fmt) => new jsPDF({ unit: "mm", format: [fmt.w, fmt.h], orientation: pdfOrientation(fmt) });

// Adds one entry's handwritten pages to the PDF, each on a page of its own size and
// orientation, with a small header strip and the image fitted below it (ratio kept).
const addEntryPages = (pdf, entry, images, patientDetails, isFirst, formats = []) => {
  const form = TAB_RX_FORMS[entry.formKey];
  const { date, time } = formatEntryWhen(entry);
  const left = [form?.entryLabel || "", patientLine(patientDetails)].filter(Boolean).join(" · ");
  images.forEach((src, i) => {
    const fmt = formats[i] || { w: 210, h: 297 };
    if (!(isFirst && i === 0)) pdf.addPage([fmt.w, fmt.h], pdfOrientation(fmt));
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const right = [`${date}, ${time}`, authorLine(entry), `Page ${i + 1} of ${images.length}`]
      .filter(Boolean)
      .join(" · ");
    pdf.setFontSize(8);
    pdf.setTextColor(69, 69, 81);
    const rightW = pdf.getTextWidth(right);
    const leftMax = Math.max(20, pageW - PDF_MARGIN * 2 - rightW - 6);
    const leftText = pdf.splitTextToSize(left, leftMax)[0] || "";
    pdf.text(leftText, PDF_MARGIN, 6.5);
    pdf.text(right, pageW - PDF_MARGIN - rightW, 6.5);

    const areaW = pageW - PDF_MARGIN * 2;
    const areaH = pageH - PDF_HEADER_H - PDF_MARGIN;
    let w = areaW;
    let h = areaH;
    try {
      const props = pdf.getImageProperties(src);
      if (props?.width && props?.height) {
        const scale = Math.min(areaW / props.width, areaH / props.height);
        w = props.width * scale;
        h = props.height * scale;
      }
    } catch (e) {
      // Unknown size: fill the area.
    }
    pdf.addImage(src, "JPEG", (pageW - w) / 2, PDF_HEADER_H, w, h);
  });
};

// The handwritten pages as one PDF (one page per canvas page, each at its own size).
export const buildTabRxPdfBlob = async (entry, { patientDetails } = {}) => {
  const images = await Promise.all((entry.pageImages || []).filter(Boolean).map(blobToDataUrl));
  if (!images.length) return null;
  const formats = await pageFormatsFor(entry, images);
  const pdf = newPdf(formats[0]);
  addEntryPages(pdf, entry, images, patientDetails, true, formats);
  return pdf.output("blob");
};

export const tabRxPdfFileName = (entry, patientDetails) => {
  const form = TAB_RX_FORMS[entry.formKey];
  const { date } = formatEntryWhen(entry);
  const name = (patientDetails?.details?.name || "patient").replace(/\s+/g, "_");
  return `${name}_${(form?.entryLabel || "Form").replace(/\s+/g, "_")}_${date.replace(/\s+/g, "-")}.pdf`;
};

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

// Downloads the handwritten pages as a PDF.
export const downloadTabRxEntryPdf = async (entry, { patientDetails } = {}) => {
  const blob = await buildTabRxPdfBlob(entry, { patientDetails });
  if (!blob) return;
  saveBlob(blob, tabRxPdfFileName(entry, patientDetails));
};

// ---- All written entries of a form (page-level Print / Preview / Download) ---------
const sortedByDate = (entries = []) =>
  [...entries].sort((a, b) => dayjs(a.entryDate || a.createdAt).valueOf() - dayjs(b.entryDate || b.createdAt).valueOf());

const entriesWithImages = async (entries = []) =>
  (
    await Promise.all(
      sortedByDate(entries).map(async (entry) => {
        const images = await Promise.all((entry.pageImages || []).filter(Boolean).map(blobToDataUrl));
        return { entry, images, formats: await pageFormatsFor(entry, images) };
      })
    )
  ).filter((row) => row.images.length);

// One PDF with every written page of the given entries, oldest first, each page
// stamped with its entry's header.
export const buildTabRxEntriesPdfBlob = async (entries = [], { patientDetails } = {}) => {
  const rows = await entriesWithImages(entries);
  if (!rows.length) return null;
  const pdf = newPdf(rows[0].formats[0]);
  rows.forEach(({ entry, images, formats }, i) => addEntryPages(pdf, entry, images, patientDetails, i === 0, formats));
  return pdf.output("blob");
};

// e.g. Patient_Progress_Notes_written_12-Sep-2026.pdf, or with a range when the
// entries span several days.
const writtenFileName = (formKey, patientDetails, entries = []) => {
  const form = TAB_RX_FORMS[formKey];
  const name = (patientDetails?.details?.name || "patient").replace(/\s+/g, "_");
  const days = sortedByDate(entries).map((e) => formatEntryWhen(e).date.replace(/\s+/g, "-"));
  const first = days[0];
  const last = days[days.length - 1];
  const range = first ? `_${first}${last && last !== first ? `_to_${last}` : ""}` : "";
  return `${name}_${(form?.title || "Written").replace(/\s+/g, "_")}_written${range}.pdf`;
};

// Opens the PDF in a new tab. The tab is opened straight away, inside the click,
// so pop-up blockers (iPad Safari) allow it; the PDF loads into it once built.
export const previewTabRxEntries = async (entries, { patientDetails } = {}) => {
  const win = window.open("", "_blank");
  if (win) {
    try {
      win.opener = null;
      win.document.title = "Preparing preview";
      win.document.body.style.cssText = "font-family: Poppins, Arial, sans-serif; color: #454551; padding: 24px;";
      win.document.body.textContent = "Preparing the preview...";
    } catch (e) {
      // Cross-origin or closed: the PDF still loads below.
    }
  }
  let blob;
  try {
    blob = await buildTabRxEntriesPdfBlob(entries, { patientDetails });
  } catch (e) {
    win?.close();
    throw e;
  }
  if (!blob) {
    win?.close();
    return false;
  }
  if (!win || win.closed) {
    toast.info("Allow pop-ups for this site to open the preview.");
    return true;
  }
  const url = URL.createObjectURL(blob);
  win.location.href = url;
  // Long enough for the tab to load the PDF.
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  return true;
};

// Prints every written page as HTML (not a PDF in a hidden frame, which iPad
// Safari does not print reliably).
export const printTabRxEntries = async (entries, { formKey, patientDetails } = {}) => {
  const rows = await entriesWithImages(entries);
  if (!rows.length) return false;
  const form = TAB_RX_FORMS[formKey || rows[0].entry.formKey];
  let offset = 0;
  const body = rows
    .map(({ entry, images, formats }) => {
      const html = pagesHtml(entry, images, patientDetails, formats, offset);
      offset += images.length;
      return html;
    })
    .join("");
  await printHtml(
    form?.title || "Written forms",
    body,
    pageSizeCss(rows.flatMap(({ formats }) => formats))
  );
  return true;
};

export const downloadTabRxEntries = async (entries, { formKey, patientDetails } = {}) => {
  const blob = await buildTabRxEntriesPdfBlob(entries, { patientDetails });
  if (!blob) return false;
  saveBlob(blob, writtenFileName(formKey, patientDetails, entries));
  return true;
};
