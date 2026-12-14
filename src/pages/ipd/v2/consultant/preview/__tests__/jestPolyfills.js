/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * Test-only globals the legacy utils graph needs under jsdom (html2pdf / firebase read
 * TextEncoder at import time). Import FIRST in a test file. Not a test (no test blocks).
 */
const { TextEncoder, TextDecoder } = require("util");

if (typeof global.TextEncoder === "undefined") global.TextEncoder = TextEncoder;
if (typeof global.TextDecoder === "undefined") global.TextDecoder = TextDecoder;

const streams = require("stream/web");

["ReadableStream", "WritableStream", "TransformStream"].forEach((name) => {
  if (typeof global[name] === "undefined" && streams[name]) global[name] = streams[name];
});

/* Jest runs every file under __tests__ as a suite: register a check only when it runs this file. */
const ownPath = typeof expect !== "undefined" && expect.getState ? String(expect.getState().testPath || "") : "";
if (/__tests__[\\/]jestPolyfills\.js$/.test(ownPath)) {
  test("jest polyfills install the globals the legacy utils graph needs", () => {
    expect(typeof global.TextEncoder).toBe("function");
    expect(typeof global.ReadableStream).toBe("function");
  });
}
