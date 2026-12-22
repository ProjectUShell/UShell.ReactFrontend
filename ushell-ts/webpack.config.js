const path = require("path");
const webpack = require("webpack");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const MinimizerPlugin = require("minimizer-webpack-plugin"); // comes with webpack
const ModuleFederationPlugin = require("webpack/lib/container/ModuleFederationPlugin");
const deps = require("./package.json").dependencies;

/*
 * Build and dev server of the U-Shell (React SPA, host of the module federation).
 *
 *   npm run build            production bundle in dist/ (npm packages of the libraries)
 *   npm start                dev server on http://localhost:3000 against the UShell.DemoApp
 *                            (http://localhost:5300) with the library sources of the sibling repos
 *   npm run start:packages   dev server against the DemoApp with the npm packages of the libraries
 *
 * Options (webpack --env ...):
 *
 *   bff=<url>     UniversalBFF the dev server proxies to (default http://localhost:5300, the DemoApp):
 *                 portfolio, module.json, module UIs and APIs, OAuth endpoints. Same origin, no CORS,
 *                 the logon redirect returns to the dev server.
 *
 *   localLibs     Use the TypeScript sources (and the theme) of the sibling repositories instead of
 *                 the npm packages:
 *                   ../../UShell.CommonComponents.JS   (ushell-common-components)
 *                   ../../UShell.ModuleBase.JS         (ushell-modulebase)
 *                 Changes there are picked up by hot reload, no separate build or 'npm link' needed.
 *
 *   designer=<origin>[,<origin>]
 *                 Designers that may show the dev server as preview (see DesignerPreview.ts), default
 *                 http://localhost:3020 (the ushell-designer) and http://localhost:5300 (the designer
 *                 hosted by the DemoApp); 'designer=none' switches it off.
 *                 Production builds never allow it - a hosting would have to add the meta tag.
 *
 *   moduleDev=<key>@<url>[,<key>@<url>]
 *                 Serve the UI bundle of a module ('/{key}/ui/...') from its own webpack dev server
 *                 instead of the BFF (hot reload while developing the module), e.g.
 *                 --env moduleDev=todo@http://localhost:3003
 */
module.exports = (env = {}, argv = {}) => {
  const isDevServer = !!env.WEBPACK_SERVE;
  const isProduction = argv.mode === "production";
  const bffUrl = env.bff || "http://localhost:5300";
  const useLocalLibs = !!env.localLibs;
  const designerOrigins =
    isDevServer && env.designer !== "none"
      ? String(env.designer || "http://localhost:3020,http://localhost:5300").split(",").join(" ")
      : "";
  const moduleDevServers = parseModuleDevServers(env.moduleDev);

  const commonComponentsRoot = path.resolve(__dirname, "../../UShell.CommonComponents.JS");
  const moduleBaseRoot = path.resolve(__dirname, "../../UShell.ModuleBase.JS");

  return {
    // asynchronous boundary (import("./App")) required by module federation for shared modules
    entry: "./src/index.ts",
    output: {
      path: path.resolve(__dirname, "dist"),
      publicPath: "",
      // with localLibs the library sources are both shared modules and direct imports, which
      // yields two different chunks with the same (named) file name
      ...(useLocalLibs ? { chunkFilename: "[name].[contenthash:8].js" } : {}),
    },
    devtool: isProduction ? false : "eval-cheap-module-source-map",
    // terser instead of webpack's own minifiers (5.114): its JavaScript minifier breaks the bundle
    // (empty page, no error), its html minifier would strip the attribute quotes of the index.html,
    // which HtmlWebpackPlugin minifies keeping the markup the hosting rewrites
    optimization: { minimizer: [new MinimizerPlugin({ minify: MinimizerPlugin.terserMinify })] },
    devServer: isDevServer
      ? {
          port: 3000,
          // workspace routes contain dots (e.g. '/depot.Customers'), so they must not be treated as files
          historyApiFallback: { disableDotRule: true },
          client: { overlay: { errors: true, warnings: false } },
          proxy: [
            ...moduleDevServers.map((m) => ({
              context: [`/${m.key}/ui/`],
              target: m.url,
              pathRewrite: { [`^/${m.key}/ui/`]: "/" },
              changeOrigin: true,
            })),
            { context: (pathname) => isBffPath(pathname), target: bffUrl, changeOrigin: true, secure: false },
          ],
        }
      : undefined,
    module: {
      rules: [
        // the libraries are type-checked by their own builds: transpile only, each with its own tsconfig
        ...(useLocalLibs
          ? [commonComponentsRoot, moduleBaseRoot].map((libRoot) => ({
              test: /\.tsx?$/,
              include: path.join(libRoot, "src"),
              use: {
                loader: "ts-loader",
                options: {
                  instance: path.basename(libRoot),
                  configFile: path.join(libRoot, "tsconfig.json"),
                  transpileOnly: true,
                  onlyCompileBundledFiles: true,
                },
              },
            }))
          : []),
        {
          test: /\.tsx?$/,
          exclude: [/node_modules/, commonComponentsRoot, moduleBaseRoot],
          use: "ts-loader",
        },
        {
          test: /\.css$/i,
          use: ["style-loader", "css-loader", "postcss-loader"],
        },
      ],
    },
    resolve: {
      extensions: [".tsx", ".jsx", ".ts", ".js"],
      // the shell's node_modules first: one instance of react, react-query, ... also for the local libraries
      modules: [path.resolve(__dirname, "node_modules"), "node_modules"],
      alias: useLocalLibs
        ? {
            "ushell-common-components/dist/esm": path.join(commonComponentsRoot, "src"),
            "ushell-common-components/dist/cjs": path.join(commonComponentsRoot, "src"),
            "ushell-common-components$": path.join(commonComponentsRoot, "src/index.tsx"),
            "ushell-modulebase$": path.join(moduleBaseRoot, "src/index.ts"),
          }
        : {},
    },
    plugins: [
      ...(useLocalLibs
        ? [new webpack.NormalModuleReplacementPlugin(/styles[\\/]shell\.css$/, (r) => {
            r.request = r.request.replace(/shell\.css$/, "shell.local-libs.css");
          })]
        : []),
      new ModuleFederationPlugin({
        name: "ushell",
        filename: "remoteEntry.js",
        remotes: {},
        exposes: {},
        shared: buildSharedDependencies(useLocalLibs, commonComponentsRoot, moduleBaseRoot),
      }),
      new HtmlWebpackPlugin({
        template: "./src/index.html",
        // dev server: the portfolio is served (proxied) from the root, as UniversalBFF does it.
        // production: no meta tag - the hosting inserts it, without hosting '<base>portfolio' is used
        portfolioLocation: isDevServer ? "/" : "",
        versionLabel: isDevServer ? "dev" : "{{currentVersion}}",
        designerOrigins,
        // the hosting looks for the literal '<base href="/"/>': keep quotes and closing slashes
        minify: isProduction
          ? {
              collapseWhitespace: true,
              keepClosingSlash: true,
              removeComments: true,
              removeAttributeQuotes: false,
              removeRedundantAttributes: false,
              useShortDoctype: true,
            }
          : false,
      }),
    ],
  };
};

/** all dependencies are shared; react/react-dom as singletons (one React for shell and modules) */
function buildSharedDependencies(useLocalLibs, commonComponentsRoot, moduleBaseRoot) {
  const shared = {
    ...deps,
    react: { singleton: true, requiredVersion: deps.react },
    "react-dom": { singleton: true, requiredVersion: deps["react-dom"] },
  };
  if (useLocalLibs) {
    // provided to the remote modules from source as well; announced with the version of the
    // installed npm package, so that the modules' requiredVersion ranges are still satisfied
    const localShare = (name, sourceIndex) => ({
      import: sourceIndex,
      singleton: true,
      requiredVersion: false,
      version: require(`./node_modules/${name}/package.json`).version,
    });
    shared["ushell-common-components"] = localShare(
      "ushell-common-components",
      path.join(commonComponentsRoot, "src/index.tsx"),
    );
    shared["ushell-modulebase"] = localShare("ushell-modulebase", path.join(moduleBaseRoot, "src/index.ts"));
  }
  return shared;
}

function parseModuleDevServers(value) {
  return String(value || "")
    .split(",")
    .filter((e) => e.includes("@"))
    .map((e) => ({ key: e.substring(0, e.indexOf("@")), url: e.substring(e.indexOf("@") + 1) }));
}

/**
 * Requests that belong to UniversalBFF (everything else is served by the dev server):
 *   /oauth2/...                       logon, token, introspection
 *   /*.json                           portfolio index and portfolios ('/default.portfolio.json')
 *   /{moduleKey}/module.json          module descriptions
 *   /{moduleKey}/ui/...               module bundles
 *   /{moduleKey}/api/...              module backends (UJMW / FUSE)
 *   /docs, /swagger                   API documentation
 */
function isBffPath(pathname) {
  return (
    /^\/oauth2(\/|$)/i.test(pathname) ||
    /^\/[^/]+\.json$/i.test(pathname) ||
    /^\/[^/]+\/module\.json$/i.test(pathname) ||
    /^\/[^/]+\/(ui|api)(\/|$)/i.test(pathname) ||
    /^\/(docs|swagger)(\/|$)/i.test(pathname)
  );
}
