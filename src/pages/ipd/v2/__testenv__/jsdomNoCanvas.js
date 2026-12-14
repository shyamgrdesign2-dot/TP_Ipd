/**
 * Jest environment for v2 tests: jsdom with the optional `canvas` peer hidden.
 *
 * node_modules/canvas is installed without its native build (build/Release/canvas.node), and
 * jsdom requires `canvas` whenever it can resolve it, so every jsdom suite in this repo fails to
 * start ("Cannot find module '../build/Release/canvas.node'"). This environment makes `canvas`
 * unresolvable for jsdom only, then hands over to the standard jest-environment-jsdom.
 *
 * Use it with a docblock at the very top of a v2 test file:
 *   /** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js *\/
 */
const Module = require("module");

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolveWithoutCanvas(request, parent, ...rest) {
  if (request === "canvas" && parent && /[\\/]jsdom[\\/]/.test(parent.filename || "")) {
    const error = new Error("Cannot find module 'canvas' (hidden for jsdom in v2 tests)");
    error.code = "MODULE_NOT_FOUND";
    throw error;
  }
  return originalResolve.call(this, request, parent, ...rest);
};

const JsdomEnvironment = require("jest-environment-jsdom");

module.exports = JsdomEnvironment.default || JsdomEnvironment;
