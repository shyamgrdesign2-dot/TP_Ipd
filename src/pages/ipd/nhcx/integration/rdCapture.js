/**
 * Mantra RD capture for NHCX fingerprint presence.
 * Same enrolment settings as ABHA: env=P, WADH = Base64(SHA-256("2.5FYYNN")).
 * Returns only the base64 of the whole PidData XML. Callers must not store it.
 */

const PORT_START = 11100;
const PORT_END = 11120;
const DISCOVER_MS = 800;
const CAPTURE_MS = 25000;
const IRIS_CAPTURE_MS = 30000;
export const DEVICE_UNAVAILABLE = "Unable to connect to the biometric device. Please check the device connection and try again.";
export const IRIS_NOT_READY = "Iris scanner is not ready. Check that it is plugged in and that Mantra MarVis is closed.";

function rdOrigin() {
  const secure = typeof window !== "undefined" && window.location?.protocol === "https:";
  return secure ? "https://127.0.0.1:" : "http://127.0.0.1:";
}

async function rdText(url, method, body, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
      body,
      signal: controller.signal,
    });
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function readyMantra(xml) {
  if (!xml || typeof DOMParser === "undefined") return false;
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const service = doc.querySelector("RDService");
  if (!service) return false;
  const info = service.getAttribute("info") || "";
  const status = String(service.getAttribute("status") || "").toUpperCase();
  if (!/mantra/i.test(info) || status !== "READY") return false;
  return [...doc.querySelectorAll("Interface")].some((node) => node.getAttribute("path") === "/rd/capture");
}

async function discoverMantra() {
  const origin = rdOrigin();
  for (let port = PORT_START; port <= PORT_END; port += 1) {
    try {
      const xml = await rdText(`${origin}${port}`, "RDSERVICE", undefined, DISCOVER_MS);
      if (readyMantra(xml)) return `${origin}${port}`;
    } catch {
      /* try the next port */
    }
  }
  throw new Error(DEVICE_UNAVAILABLE);
}

async function wadhFor(phrase) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(phrase));
  const bytes = new Uint8Array(digest);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function xmlToBase64(xml) {
  return btoa(unescape(encodeURIComponent(xml)));
}

/** Base64(SHA-256("2.5FYYNN")) — enrolment WADH for a fingerprint device. */
export async function fingerprintWadh() {
  return wadhFor("2.5FYYNN");
}

/** Base64(SHA-256("2.5IYYNN")) — enrolment WADH for an iris device. */
export async function irisWadh() {
  return wadhFor("2.5IYYNN");
}

function pidOptions(wadh) {
  return `<?xml version="1.0"?>`
    + `<PidOptions ver="1.0">`
    + `<Opts fCount="1" fType="2" iCount="0" pCount="0" format="0" pidVer="2.0" `
    + `posh="UNKNOWN" timeout="20000" env="P" wadh="${wadh}" />`
    + `<CustOpts><Param name="mantrakey" value="" /></CustOpts>`
    + `</PidOptions>`;
}

/**
 * Discover a ready Mantra scanner and capture one finger.
 * @returns {Promise<{ fullXmlBase64: string }>}
 */
export async function captureMantraPid() {
  const base = await discoverMantra();
  const wadh = await fingerprintWadh();
  let xml;
  try {
    xml = await rdText(`${base}/rd/capture`, "CAPTURE", pidOptions(wadh), CAPTURE_MS);
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error("Biometric capture took too long and was not completed. Please try again.");
    }
    throw new Error(DEVICE_UNAVAILABLE);
  }
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const resp = doc.querySelector("Resp");
  const errCode = resp?.getAttribute("errCode");
  if (errCode !== "0") {
    throw new Error(resp?.getAttribute("errInfo") || "Capture failed");
  }
  return { fullXmlBase64: xmlToBase64(xml) };
}

function irisCaptureTarget(xml) {
  if (!xml || typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const service = doc.querySelector("RDService");
  if (!service) return null;
  const info = service.getAttribute("info") || "";
  if (!/iris/i.test(info)) return null;
  const capture = [...doc.querySelectorAll("Interface")].find(
    (node) => String(node.getAttribute("id") || "").toUpperCase() === "CAPTURE",
  );
  const path = String(capture?.getAttribute("path") || "");
  return {
    ready: String(service.getAttribute("status") || "").toUpperCase() === "READY" && Boolean(path),
    path: path.startsWith("/") ? path : `/${path}`,
  };
}

async function discoverIris() {
  const origin = rdOrigin();
  let sawNotReady = false;
  for (let port = PORT_START; port <= PORT_END; port += 1) {
    try {
      const xml = await rdText(`${origin}${port}`, "RDSERVICE", undefined, DISCOVER_MS);
      const target = irisCaptureTarget(xml);
      if (!target) continue;
      if (target.ready) return `${origin}${port}${target.path}`;
      sawNotReady = true;
    } catch {
      /* try the next port */
    }
  }
  throw new Error(sawNotReady ? IRIS_NOT_READY : DEVICE_UNAVAILABLE);
}

function irisPidOptions(wadh) {
  return `<?xml version="1.0"?>`
    + `<PidOptions ver="1.0">`
    + `<Opts fCount="0" fType="0" iCount="1" iType="0" pCount="0" format="0" pidVer="2.0" `
    + `posh="UNKNOWN" timeout="20000" env="P" wadh="${wadh}" />`
    + `<CustOpts><Param name="mantrakey" value="" /></CustOpts>`
    + `</PidOptions>`;
}

/**
 * Discover a ready iris RD service and capture one iris.
 * A device error does not use the txnId. Callers must not store the PID.
 * @returns {Promise<{ fullXmlBase64: string }>}
 */
export async function captureIrisPid() {
  const captureUrl = await discoverIris();
  const wadh = await irisWadh();
  let xml;
  try {
    xml = await rdText(captureUrl, "CAPTURE", irisPidOptions(wadh), IRIS_CAPTURE_MS);
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error("Iris capture took too long and was not completed. Please try again.");
    }
    throw new Error(DEVICE_UNAVAILABLE);
  }
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const resp = doc.querySelector("Resp");
  const errCode = resp?.getAttribute("errCode");
  if (errCode !== "0") {
    throw new Error(resp?.getAttribute("errInfo") || "Capture failed");
  }
  return { fullXmlBase64: xmlToBase64(xml) };
}
