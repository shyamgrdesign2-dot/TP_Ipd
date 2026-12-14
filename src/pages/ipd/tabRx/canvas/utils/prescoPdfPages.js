import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.entry";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const RENDER_SCALE = 2;
const MAX_PAGES = 25;

const looksLikePdf = (bytes) =>
  !!bytes &&
  bytes.length >= 5 &&
  bytes[0] === 0x25 &&
  bytes[1] === 0x50 &&
  bytes[2] === 0x44 &&
  bytes[3] === 0x46 &&
  bytes[4] === 0x2d;

const looksLikePng = (bytes) =>
  !!bytes &&
  bytes.length >= 4 &&
  bytes[0] === 0x89 &&
  bytes[1] === 0x50 &&
  bytes[2] === 0x4e &&
  bytes[3] === 0x47;

const looksLikeJpeg = (bytes) =>
  !!bytes && bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

const sniffPreview = (bytes, max = 80) => {
  try {
    return String.fromCharCode(...bytes.slice(0, max)).replace(/\s+/g, " ");
  } catch {
    return "";
  }
};

const extensionHint = (fileUrl = "") => {
  try {
    const path = new URL(fileUrl).pathname.toLowerCase();
    if (path.endsWith(".pdf")) return "pdf";
    if (path.endsWith(".png")) return "png";
    if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "jpeg";
    if (path.endsWith(".webp")) return "webp";
    return "";
  } catch {
    return "";
  }
};

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read template image"));
    reader.readAsDataURL(blob);
  });

const renderPdfPageToJpeg = async (page) => {
  const viewport = page.getViewport({ scale: RENDER_SCALE });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({
    canvasContext: context,
    viewport,
    background: "white",
  }).promise;
  return canvas.toDataURL("image/jpeg", 0.92);
};

const rasterizePdfFromUrl = async (fileUrl) => {
  try {
    const pdf = await pdfjsLib.getDocument({
      url: fileUrl,
      withCredentials: false,
      disableRange: true,
      disableStream: true,
      disableAutoFetch: true,
    }).promise;
    const numPages = Math.min(pdf.numPages || 0, MAX_PAGES);
    if (numPages < 1) throw new Error("Template PDF has no pages");
    const urls = [];
    for (let i = 1; i <= numPages; i += 1) {
      urls.push(await renderPdfPageToJpeg(await pdf.getPage(i)));
    }
    return urls;
  } catch (urlErr) {
    // eslint-disable-next-line no-console
    console.warn("[prescoPdfPages] getDocument(url) failed, trying bytes", urlErr);
  }

  const res = await fetch(fileUrl, { mode: "cors", credentials: "omit" });
  if (!res.ok) throw new Error(`Could not download template PDF (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!looksLikePdf(bytes)) {
    throw new Error("Template file is not a valid PDF.");
  }
  const pdf = await pdfjsLib.getDocument({
    data: bytes,
    disableRange: true,
    disableStream: true,
  }).promise;
  const numPages = Math.min(pdf.numPages || 0, MAX_PAGES);
  if (numPages < 1) throw new Error("Template PDF has no pages");
  const urls = [];
  for (let i = 1; i <= numPages; i += 1) {
    urls.push(await renderPdfPageToJpeg(await pdf.getPage(i)));
  }
  return urls;
};

/**
 * Image templates (PNG/JPEG/…): embed as a data URL so canvas backgrounds
 * work even when the blob host blocks cross-origin <img> canvas use.
 */
const rasterizeImageFromUrl = async (fileUrl, contentType, bytes) => {
  let data = bytes;
  let mime = contentType?.startsWith("image/")
    ? contentType.split(";")[0].trim()
    : "";

  if (!data?.length) {
    const res = await fetch(fileUrl, { mode: "cors", credentials: "omit" });
    if (!res.ok) throw new Error(`Could not download template image (${res.status})`);
    mime = mime || (res.headers.get("content-type") || "").split(";")[0].trim();
    data = new Uint8Array(await res.arrayBuffer());
  }

  if (!mime) {
    mime = looksLikePng(data)
      ? "image/png"
      : looksLikeJpeg(data)
        ? "image/jpeg"
        : "image/png";
  }

  const blob = new Blob([data], { type: mime });
  return [await blobToDataUrl(blob)];
};

/**
 * Download a Presco template file (PDF or image) and return page image URL(s)
 * for canvas backgrounds.
 *
 * @param {string} fileUrl Signed URL from GET /presco/templates
 * @returns {Promise<string[]>} one URL per canvas page
 */
export const rasterizePrescoPdfToPageUrls = async (fileUrl) => {
  if (!fileUrl) {
    throw new Error("Template file URL is missing");
  }

  const ext = extensionHint(fileUrl);

  // Fast path from URL extension
  if (ext === "pdf") {
    return rasterizePdfFromUrl(fileUrl);
  }
  if (ext === "png" || ext === "jpeg" || ext === "webp") {
    return rasterizeImageFromUrl(fileUrl);
  }

  // Unknown extension — sniff Content-Type / magic bytes
  const res = await fetch(fileUrl, { mode: "cors", credentials: "omit" });
  if (!res.ok) {
    throw new Error(`Could not download template file (${res.status})`);
  }
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const bytes = new Uint8Array(await res.arrayBuffer());

  if (looksLikePdf(bytes) || contentType.includes("application/pdf")) {
    const pdf = await pdfjsLib.getDocument({
      data: bytes,
      disableRange: true,
      disableStream: true,
    }).promise;
    const numPages = Math.min(pdf.numPages || 0, MAX_PAGES);
    if (numPages < 1) throw new Error("Template PDF has no pages");
    const urls = [];
    for (let i = 1; i <= numPages; i += 1) {
      urls.push(await renderPdfPageToJpeg(await pdf.getPage(i)));
    }
    return urls;
  }

  if (
    looksLikePng(bytes) ||
    looksLikeJpeg(bytes) ||
    contentType.startsWith("image/")
  ) {
    return rasterizeImageFromUrl(fileUrl, contentType, bytes);
  }

  // eslint-disable-next-line no-console
  console.error("[prescoPdfPages] Unsupported template file", {
    contentType,
    byteLength: bytes.length,
    preview: sniffPreview(bytes),
    fileUrl: fileUrl?.slice?.(0, 120),
  });
  throw new Error(
    "Template file must be a PDF or image (PNG/JPEG). Re-open the form if the link expired."
  );
};

/**
 * Attach rasterized pages onto a Presco drawer template object so the existing
 * canvas letterhead path (uploaded_files[i].file_url) can render them.
 */
export const withPrescoPageImages = async (template) => {
  if (!template) return null;
  if (template.source !== "presco") return template;
  if (template.uploaded_files?.length) return template;

  const pageUrls = await rasterizePrescoPdfToPageUrls(template.fileUrl);
  return {
    ...template,
    uploaded_files: pageUrls.map((file_url, index) => ({
      file_url,
      url: file_url,
      order: index + 1,
    })),
    pages: pageUrls,
  };
};
