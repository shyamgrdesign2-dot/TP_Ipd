// rspack.config.js
const path = require("path");
const fs = require("fs");
const { rspack, CssExtractRspackPlugin } = require("@rspack/core");
const { default: HtmlRspackPlugin } = require("@rspack/plugin-html");
const InterpolateHtmlPlugin = require("react-dev-utils/InterpolateHtmlPlugin");
const getClientEnvironment = require("./env");

// You can reuse your existing paths file if you want:
const paths = require("./paths"); // reuse existing CRA paths helper

const isProd = process.env.NODE_ENV === "production";
const reactAppEnv = process.env.REACT_APP_ENV || "ipd";
// const isProdEnv = reactAppEnv === "prod";
// const isLocalEnv = reactAppEnv === "local" || reactAppEnv === "dev";
const isProdEnv = false;
const isLocalEnv = false;
const enableMF = true;

// Rough equivalent of your CRA env injection
const rawPublicPath = paths.publicUrlOrPath || "/";
const publicPath = rawPublicPath || "/";
const publicUrl = rawPublicPath.replace(/\/$/, "");
const clientEnv = getClientEnvironment(publicUrl);
const htmlTemplateEnv = {
  ...clientEnv.raw,
  REACT_APP_ENV: clientEnv.raw.REACT_APP_ENV || reactAppEnv,
  PUBLIC_URL: publicUrl,
};

class CopyCssForMiniCssFPlugin {
  apply(compiler) {
    compiler.hooks.done.tap("CopyCssForMiniCssFPlugin", () => {
      const outDir = compiler.outputPath;
      const cssDir = path.join(outDir, "static/css");
      if (!fs.existsSync(cssDir)) {
        return;
      }

      for (const file of fs.readdirSync(cssDir)) {
        const match = file.match(/^(\d+)\.[^.]+\.chunk\.css$/);
        if (!match) continue;
        const targetPath = path.join(outDir, `${match[1]}.css`);
        fs.copyFileSync(path.join(cssDir, file), targetPath);
      }
    });
  }
}
const envDefine = {
  "process.env": {
    ...Object.fromEntries(
      Object.entries(clientEnv.raw).map(([key, value]) => [
        key,
        JSON.stringify(value),
      ])
    ),
    REACT_APP_ENV: JSON.stringify(reactAppEnv),
    PUBLIC_URL: JSON.stringify(publicUrl),
  },
};

module.exports = {
  mode: isProd ? "production" : "development",
  target: ["web", "es2020"],
  entry: paths.appIndexJs || "./src/index.js",
  output: {
    path: paths.appBuild || path.resolve(__dirname, "build"),
    filename: "static/js/[name].[contenthash:8].js",
    chunkFilename: "static/js/[name].[contenthash:8].chunk.js",
    publicPath,
    assetModuleFilename: "static/media/[name].[hash][ext]",
  },
  builtins: {
    clean: true,
    presetEnv: {
      targets: "defaults",
    },
    react: {
      runtime: "automatic",
      development: !isProd,
      refresh: false,
    },
  },
  devtool: "source-map", // prod only – we already decided no sourcemaps
  cache: {
    type: "filesystem",
  },
  resolve: {
    extensions: [".js", ".jsx", ".ts", ".tsx", ".json"],
    alias: {
      "react/jsx-runtime": path.resolve(
        process.cwd(),
        "node_modules/react/jsx-runtime.js"
      ),
      "react/jsx-dev-runtime": path.resolve(
        process.cwd(),
        "node_modules/react/jsx-dev-runtime.js"
      ),
    },
    symlinks: false,
  },
  module: {
    parser: {
      javascript: {
        jsx: true,
      },
    },
    rules: [
      // JS/TS with SWC (handles JSX for app code and deps that ship JSX)
      {
        test: /\.(js|mjs|jsx|ts|tsx)$/,
        // Allow node_modules because some deps ship JSX (react-multi-carousel, react-slick, etc.)
        exclude: /node_modules\/(?!(@lottiefiles|react-(multi-carousel|slick)|jodit-react|react-pdf|react-pdf-html|@react-pdf|react-hook-form|react-image-crop))/,
        use: [
          {
            loader: "builtin:swc-loader",
            options: {
              jsc: {
                parser: {
                  syntax: "ecmascript",
                  jsx: true,
                },
                transform: {
                  react: {
                    runtime: "automatic",
                    development: !isProd,
                  },
                },
              },
            },
          },
        ],
      },
      // images
      {
        test: [/\.bmp$/, /\.gif$/, /\.jpe?g$/, /\.png$/],
        type: "asset",
        parser: {
          dataUrlCondition: {
            maxSize: 10_000,
          },
        },
      },
      // svg via svgr (similar to your current setup)
      {
        test: /\.svg$/,
        issuer: /\.[jt]sx?$/,
        use: [
          {
            loader: require.resolve("@svgr/webpack"),
            options: {
              prettier: false,
              svgo: false,
              svgoConfig: {
                plugins: [{ removeViewBox: false }],
              },
              titleProp: true,
              ref: true,
            },
          },
          {
            loader: require.resolve("file-loader"),
            options: {
              name: "static/media/[name].[hash].[ext]",
            },
          },
        ],
      },
      // CSS
      {
        test: /\.css$/,
        exclude: /\.module\.css$/,
        use: [
          CssExtractRspackPlugin.loader,
          {
            loader: require.resolve("css-loader"),
            options: {
              importLoaders: 1,
              modules: {
                mode: "icss",
              },
            },
          },
          {
            loader: require.resolve("postcss-loader"),
            options: {
              postcssOptions: {
                plugins: [
                  "postcss-flexbugs-fixes",
                  [
                    "postcss-preset-env",
                    {
                      autoprefixer: { flexbox: "no-2009" },
                      stage: 3,
                    },
                  ],
                  "postcss-normalize",
                ],
              },
            },
          },
        ],
        sideEffects: true,
      },
      // CSS Modules
      {
        test: /\.module\.css$/,
        use: [
          CssExtractRspackPlugin.loader,
          {
            loader: require.resolve("css-loader"),
            options: {
              importLoaders: 1,
              modules: {
                localIdentName: "[local]__[hash:base64:5]",
              },
            },
          },
        ],
      },
      // SCSS
      {
        test: /\.(scss|sass)$/,
        exclude: /\.module\.(scss|sass)$/,
        use: [
          CssExtractRspackPlugin.loader,
          {
            loader: require.resolve("css-loader"),
            options: {
              importLoaders: 3,
              modules: {
                mode: "icss",
              },
            },
          },
          {
            loader: require.resolve("postcss-loader"),
            options: {
              postcssOptions: {
                plugins: [
                  "postcss-flexbugs-fixes",
                  [
                    "postcss-preset-env",
                    {
                      autoprefixer: { flexbox: "no-2009" },
                      stage: 3,
                    },
                  ],
                ],
              },
            },
          },
          {
            loader: require.resolve("sass-loader"),
            options: {
              sourceMap: false,
              additionalData: `
                @import "${paths.appSrc}/assets/scss/themeVariables.scss";
                @import "${paths.appSrc}/assets/scss/_typography-mixins.scss";
                @import "${paths.appSrc}/assets/scss/_mixins.scss";
                @import "${paths.appSrc}/assets/scss/_utilities.scss";
              `,
            },
          },
        ],
        sideEffects: true,
      },
      // SCSS Modules
      {
        test: /\.module\.(scss|sass)$/,
        use: [
          CssExtractRspackPlugin.loader,
          {
            loader: require.resolve("css-loader"),
            options: {
              importLoaders: 3,
              modules: {
                localIdentName: "[local]__[hash:base64:5]",
              },
            },
          },
          {
            loader: require.resolve("sass-loader"),
            options: {
              sourceMap: false,
            },
          },
        ],
      },
      // Fallback asset loader
      {
        exclude: [/^$/, /\.(js|mjs|jsx|ts|tsx)$/, /\.html$/, /\.json$/],
        type: "asset/resource",
      },
    ],
  },
  optimization: {
    minimize: false,            // <– turn off minification
    minimizer: [
      // Rspack has its own minimizer, but you can configure as needed
      "...",
    ],
    splitChunks: {
      chunks: "all",
    },
  },
  plugins: [
    new HtmlRspackPlugin({
      template: paths.appHtml || "./public/index.html",
      scriptLoading: "module",
      inject: true,
      templateParameters: {
        PUBLIC_URL: publicUrl,
        process: {
          env: htmlTemplateEnv,
        },
      },
    }),
    new InterpolateHtmlPlugin(HtmlRspackPlugin, htmlTemplateEnv),
    new rspack.DefinePlugin(envDefine),

    // CSS extraction
    new CssExtractRspackPlugin({
      filename: "[id].css",
      chunkFilename: "[id].css",
    }),
    new CopyCssForMiniCssFPlugin(),

    // Module Federation (host) – ported from your current config
    enableMF &&
      new rspack.container.ModuleFederationPlugin({
        name: "host",
        remotes: {
          shared_ui: "module https://pm-storybook-ui-uat.kindmushroom-6f77b425.centralindia.azurecontainerapps.io/assets/remoteEntry.js",
        },
        shared: {
          react: { singleton: true, requiredVersion: false, eager: false },
          "react-dom": { singleton: true, requiredVersion: false, eager: false },
          "react/jsx-runtime": {
            singleton: true,
            requiredVersion: false,
            eager: false,
          },
          "react/jsx-dev-runtime": {
            singleton: true,
            requiredVersion: false,
            eager: false,
          },
        },
      }),
  ],
  performance: false,
};
