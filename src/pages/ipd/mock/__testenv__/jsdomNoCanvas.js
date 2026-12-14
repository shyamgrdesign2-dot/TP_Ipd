/* eslint-env node */
/**
 * Jest environment for the IPD mock tests: jsdom with the optional `canvas` peer hidden
 * (node_modules/canvas has no native build here, and jsdom requires it when resolvable).
 * Same approach as src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js, kept local so the mock
 * folder stays self-contained.
 */
const Module = require("module");

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolveWithoutCanvas(request, parent, ...rest) {
  if (request === "canvas" && parent && /[\\/]jsdom[\\/]/.test(parent.filename || "")) {
    const error = new Error("Cannot find module 'canvas' (hidden for jsdom in IPD mock tests)");
    error.code = "MODULE_NOT_FOUND";
    throw error;
  }
  return originalResolve.call(this, request, parent, ...rest);
};

const JsdomEnvironment = require("jest-environment-jsdom");

module.exports = JsdomEnvironment.default || JsdomEnvironment;
