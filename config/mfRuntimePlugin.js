// Small shim so Rspack's runtimePlugins can import a callable module.
// It returns the MF webpack bundler runtime object.
module.exports = () =>
  require("@module-federation/webpack-bundler-runtime/dist/index.cjs.cjs");
