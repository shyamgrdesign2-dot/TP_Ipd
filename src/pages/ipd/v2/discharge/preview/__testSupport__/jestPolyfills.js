/**
 * Test-only globals the legacy utils graph needs under jsdom (html2pdf / firebase read
 * TextEncoder at import time). Import FIRST in a test file. Not a test (outside __tests__).
 */
const { TextEncoder, TextDecoder } = require("util");

if (typeof global.TextEncoder === "undefined") global.TextEncoder = TextEncoder;
if (typeof global.TextDecoder === "undefined") global.TextDecoder = TextDecoder;

const streams = require("stream/web");

["ReadableStream", "WritableStream", "TransformStream"].forEach((name) => {
  if (typeof global[name] === "undefined" && streams[name]) global[name] = streams[name];
});
