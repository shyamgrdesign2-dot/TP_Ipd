/**
 * Test-only: jsdom has no TextEncoder / TextDecoder, and the legacy utils graph (html2pdf.js,
 * @react-pdf) reads them at import time. Import FIRST in a test file. Not a test.
 */
const util = require("util");

if (typeof global.TextEncoder === "undefined") global.TextEncoder = util.TextEncoder;
if (typeof global.TextDecoder === "undefined") global.TextDecoder = util.TextDecoder;
