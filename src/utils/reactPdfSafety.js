/**
 * react-pdf / pdfjs teardown safety.
 *
 * When a <Document>/<Page> unmounts while a page render is still in flight (e.g. navigating away
 * from a print preview), pdfjs destroys its worker and the pending render task rejects with
 * "Worker was terminated". This is benign — the component is already gone — but it surfaces as an
 * uncaught promise rejection (and CRA's dev overlay). We install a single global guard that
 * swallows exactly that message so it never reaches the user.
 */

export const noop = () => {};

const BENIGN_PDF_MESSAGES = [
  "Worker was terminated",
  "Loading task cancelled",
  "Rendering cancelled",
  "sendWithPromise",
];

const isBenignPdfError = (reason) => {
  const message =
    typeof reason === "string" ? reason : reason && reason.message;
  if (!message) return false;
  return BENIGN_PDF_MESSAGES.some((fragment) => message.includes(fragment));
};

let installed = false;

export const installPdfWorkerErrorGuard = () => {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener(
    "unhandledrejection",
    (event) => {
      if (isBenignPdfError(event.reason)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
};

// Install on import so any module that renders a react-pdf viewer is covered.
installPdfWorkerErrorGuard();
