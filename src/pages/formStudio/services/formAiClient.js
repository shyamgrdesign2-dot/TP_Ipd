// Browser client for the local Form Studio AI proxy (scripts/form-studio-proxy).
// The proxy holds the Anthropic API key; the browser never sees it.
//
// Contract (all JSON over HTTP, CORS allowed for localhost origins):
//   GET  /health                 -> { ok: true, model, hasKey }
//   POST /schema                 body { files: [File64] , hint? }
//                                -> { schema: FormSchema, notes?: string[] }
//   POST /fill                   body { schema: FormSchema, files: [File64], previousValues? }
//                                -> { values: FormValues, confidence?: {}, unmapped?: string[] }
// File64 = { name, mimeType, data }  (data = base64 without the data: prefix)
// Errors: non 2xx with { error: string }.
import { normalizeSchema, sanitizeValues } from "../engine/schema";
import { DISCHARGE_SUMMARY } from "../samples";

// Hosted demo build (REACT_APP_DEMO): there is no AI proxy. The calls answer from
// sample data after a short wait, so the upload, generate and digitize flows run.
const IS_DEMO = process.env.REACT_APP_DEMO === "true";
const demoWait = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener?.("abort", () => {
      clearTimeout(t);
      const e = new Error("Aborted");
      e.name = "AbortError";
      reject(e);
    });
  });
const DEMO_TEXT = {
  patient_name: "Ramesh Kumar",
  uhid: "UH-204815",
  age: 54,
  ward: "General Ward A",
  bed_no: "12",
  consultant: "Dr. Rajesh Sharma",
  provisional_diagnosis: "Community acquired pneumonia",
  final_diagnosis: "Right lower lobe pneumonia, resolved",
  icd_code: "J18.1",
};
// Demo fill: known fields get a written value, choice fields their first option.
const demoValues = (schema) => {
  const values = {};
  (schema?.sections || []).forEach((section) =>
    (section.fields || []).forEach((f) => {
      if (DEMO_TEXT[f.id] !== undefined) values[f.id] = DEMO_TEXT[f.id];
      else if ((f.type === "select" || f.type === "radio") && f.options?.length) values[f.id] = f.options[0];
      else if (f.type === "toggle") values[f.id] = true;
    })
  );
  return values;
};

export const FORM_AI_URL = process.env.REACT_APP_FORM_STUDIO_PROXY || "http://localhost:4310";

// Image and PDF pages the model can read.
export const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];
const MAX_BYTES = 20 * 1024 * 1024;

const toBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(reader.error || new Error("Could not read the file"));
    reader.readAsDataURL(blob);
  });

export const filesToPayload = async (files = []) => {
  const list = Array.from(files || []).filter(Boolean);
  if (!list.length) throw new Error("Add at least one page.");
  const out = [];
  for (let i = 0; i < list.length; i += 1) {
    const f = list[i];
    const mimeType = f.type || "image/jpeg";
    if (!ACCEPTED_TYPES.includes(mimeType)) throw new Error(`${f.name || "File"}: use an image or a PDF.`);
    if (f.size > MAX_BYTES) throw new Error(`${f.name || "File"} is larger than 20 MB.`);
    out.push({ name: f.name || `page-${i + 1}`, mimeType, data: await toBase64(f) });
  }
  return out;
};

const call = async (path, { method = "POST", body, signal } = {}) => {
  let res;
  try {
    res = await fetch(`${FORM_AI_URL}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new Error("The AI service is not running. Start it with: npm run form-studio:proxy");
  }
  let json = null;
  try {
    json = await res.json();
  } catch (e) {
    json = null;
  }
  if (!res.ok) throw new Error(json?.error || `The AI service failed (${res.status}).`);
  return json;
};

export const checkHealth = async () => {
  if (IS_DEMO) return { ok: true, model: "demo", hasKey: true };
  try {
    return await call("/health", { method: "GET" });
  } catch (e) {
    return { ok: false, error: e.message };
  }
};

// Template file(s) -> FormSchema (validated and normalised).
export const generateSchema = async ({ files, hint, signal }) => {
  const payload = await filesToPayload(files);
  if (IS_DEMO) {
    await demoWait(3000, signal);
    const name = String(files?.[0]?.name || "").replace(/\.[a-z0-9]+$/i, "").replace(/^page-\d+-\d+$/, "");
    const { schema } = normalizeSchema({
      ...DISCHARGE_SUMMARY,
      id: `frm_demo_${Date.now()}`,
      title: name || "New form",
      description: "",
    });
    return { schema, notes: ["Demo: a sample form is shown instead of reading the upload."] };
  }
  const res = await call("/schema", { body: { files: payload, hint }, signal });
  const { schema, errors } = normalizeSchema(res?.schema);
  if (!schema) throw new Error(errors[0] || "The AI did not return a usable form.");
  return { schema, notes: [...(res?.notes || []), ...errors] };
};

// Handwritten / filled page(s) + schema -> values for the fields that were written.
export const fillFromPages = async ({ schema, files, previousValues, signal }) => {
  const payload = await filesToPayload(files);
  if (IS_DEMO) {
    await demoWait(2500, signal);
    return { values: sanitizeValues(schema, demoValues(schema)), confidence: {}, unmapped: [] };
  }
  const res = await call("/fill", { body: { schema, files: payload, previousValues }, signal });
  return {
    values: sanitizeValues(schema, res?.values || {}),
    confidence: res?.confidence || {},
    unmapped: Array.isArray(res?.unmapped) ? res.unmapped : [],
  };
};
