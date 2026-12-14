/**
 * IPD medical-records helpers for NHCX attachment pickers.
 */

function asList(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.documents)) return value.documents;
  if (Array.isArray(value?.docs)) return value.docs;
  return [];
}

/** Normalize GET /docs medical_records payload into picker rows. */
export function normalizeMedicalRecordDocs(raw) {
  return asList(raw)
    .map((rec, index) => {
      const docs = rec?.docs && typeof rec.docs === "object" ? rec.docs : rec;
      const id = String(rec?._id || docs?._id || docs?.id || `doc-${index}`);
      const name = String(
        docs?.name || docs?.filename || docs?.fileName || rec?.name || "Document",
      ).trim() || "Document";
      const url = String(
        docs?.fileUrl || docs?.url || rec?.fileUrl || rec?.url || "",
      ).trim();
      const sub = String(docs?.subCategory || docs?.category || "").trim();
      const date = String(docs?.date || rec?.date || "").trim();
      const bits = [name, sub, date].filter(Boolean);
      return {
        id,
        name,
        url,
        label: bits.join(" · "),
      };
    })
    .filter((row) => row.url);
}

function guessContentType(fileName = "") {
  const lower = String(fileName).toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (/\.jpe?g$/.test(lower)) return "image/jpeg";
  return "application/octet-stream";
}

/** Download a medical-record URL into a File for NHCX documents/upload. */
export async function fileFromMedicalRecordUrl(url, fileName = "document.pdf") {
  const href = String(url || "").trim();
  if (!href) throw new Error("Medical record has no file URL");
  const res = await fetch(href);
  if (!res.ok) throw new Error("Could not download medical record");
  const blob = await res.blob();
  const type = blob.type && blob.type !== "application/octet-stream"
    ? blob.type
    : guessContentType(fileName);
  const safeName = String(fileName || "document.pdf").replace(/[^\w.\-() ]+/g, "_") || "document.pdf";
  return new File([blob], safeName, { type });
}
