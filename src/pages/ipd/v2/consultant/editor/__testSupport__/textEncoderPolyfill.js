/**
 * Test-only: jsdom has no TextEncoder / TextDecoder, and src/utils/utils.js loads html2pdf.js,
 * which needs them at import time. Import this FIRST in a test file (ES imports run in order).
 */
const util = require("util");

if (typeof global.TextEncoder === "undefined") global.TextEncoder = util.TextEncoder;
if (typeof global.TextDecoder === "undefined") global.TextDecoder = util.TextDecoder;
