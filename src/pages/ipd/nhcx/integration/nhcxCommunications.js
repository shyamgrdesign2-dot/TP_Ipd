/**
 * Payer communications from get-patient-communications or patientDetails.
 * Pre-auth and claim queries share this parser. The 2-query cap is display-only.
 */

function isBag(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asTextList(value) {
  if (value == null || value === "") return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((item) => {
    if (item == null || item === "") return "";
    if (typeof item === "string" || typeof item === "number") return String(item).trim();
    if (!isBag(item)) return "";
    return String(item.text || item.query || item.reason || item.message || item.display || "").trim();
  }).filter(Boolean);
}

function flowOf(row) {
  const raw = String(row?.flow_type || row?.flow || row?.flowType || "").toLowerCase();
  if (raw.includes("claim")) return "claim";
  if (raw.includes("pre")) return "preauth";
  return "preauth";
}

export function emptyQueryView(flow) {
  return {
    flow,
    count: 0,
    pending: false,
    queryLines: [],
    reasons: [],
    raisedAt: "",
    payerCode: "",
  };
}

/** Accept an array, `{ communications }`, or a wrapped `{ data: { communications } }`. */
export function normalizeCommunications(raw) {
  const bag = isBag(raw?.data) && (raw.data.communications || raw.data.has_pending_query != null)
    ? raw.data
    : raw;
  const list = Array.isArray(bag)
    ? bag
    : Array.isArray(bag?.communications)
      ? bag.communications
      : [];
  return list.filter(isBag).map((row) => ({
    flow: flowOf(row),
    pending: row.pending === true || String(row.status || "").toLowerCase() === "pending",
    queryLines: asTextList(row.query),
    reasons: asTextList(row.reason),
    payerCode: String(row.payer_code || row.payerCode || ""),
    correlationId: String(row.correlation_id || row.correlationId || ""),
    raisedAt: String(row.raised_at || row.raisedAt || ""),
  }));
}

export function queryView(items, flow) {
  const rows = (Array.isArray(items) ? items : []).filter((row) => row?.flow === flow);
  if (!rows.length) return emptyQueryView(flow);
  const raised = rows.map((row) => row.raisedAt).filter(Boolean).sort();
  return {
    flow,
    count: rows.length,
    pending: rows.some((row) => row.pending),
    queryLines: rows.flatMap((row) => row.queryLines || []),
    reasons: rows.flatMap((row) => row.reasons || []),
    raisedAt: raised.length ? raised[raised.length - 1] : "",
    payerCode: rows.map((row) => row.payerCode).filter(Boolean).pop() || "",
  };
}

export function splitQueryViews(raw) {
  const items = Array.isArray(raw) ? raw : normalizeCommunications(raw);
  return {
    preauth: queryView(items, "preauth"),
    claim: queryView(items, "claim"),
  };
}

/** Respond stays available while a communication is pending or the status outcome is query. */
export function respondToQueryVisible(view, outcome) {
  return view?.pending === true || outcome === "query";
}
