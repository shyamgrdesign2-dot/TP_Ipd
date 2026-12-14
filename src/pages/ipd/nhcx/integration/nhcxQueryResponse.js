/**
 * Optional remarks/files when answering a payer query (pre-auth / enhancement / claim).
 */

import { OUTCOME } from "./nhcxStatus";

const PREAUTH_QUERY_SUBMIT_TYPES = new Set([
  "pre_auth_query_response",
  "enhancement_query_response",
]);

/** Wire shape for query_response documents (never preview_url). */
export function wireQueryResponseDocuments(documents = []) {
  if (!Array.isArray(documents)) return [];
  return documents
    .filter((d) => d?.url && !/^https?:/i.test(String(d.url)))
    .map(({ url, fileName, contentType, name }) => ({
      url,
      fileName,
      contentType,
      ...(name ? { name } : {}),
    }));
}

/**
 * Build optional `query_response` for submit/draft.
 * @returns {{ remarks?: string, documents?: object[] } | null}
 */
export function buildQueryResponsePayload({ remarks, documents } = {}) {
  const text = remarks != null ? String(remarks).trim() : "";
  const docs = wireQueryResponseDocuments(documents);
  if (!text && !docs.length) return null;
  return {
    ...(text ? { remarks: text } : {}),
    ...(docs.length ? { documents: docs } : {}),
  };
}

export function isPreauthQueryResponseSubmit(submitType) {
  return PREAUTH_QUERY_SUBMIT_TYPES.has(String(submitType || "").trim());
}

export function isClaimQueryResponseSubmit({ claimOutcome, claimQueryOpen } = {}) {
  if (claimQueryOpen === true) return true;
  return String(claimOutcome || "").toLowerCase() === String(OUTCOME.QUERY || "query").toLowerCase();
}

/** Map documents/list rows into local upload descriptors. */
export function mapListedQueryResponseDocs(rows = []) {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const url = row?.url || row?.file_url || row?.storage_url || "";
      if (!url || /^https?:/i.test(String(url))) return null;
      return {
        url: String(url),
        fileName: row.fileName || row.file_name || row.name || "document.pdf",
        contentType: row.contentType || row.content_type || "application/pdf",
        ...(row.name || row.title ? { name: row.name || row.title } : {}),
      };
    })
    .filter(Boolean);
}
