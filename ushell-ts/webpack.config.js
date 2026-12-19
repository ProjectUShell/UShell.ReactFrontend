const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const ModuleFederationPlugin = require("webpack/lib/container/ModuleFederationPlugin");
const deps = require("./package.json").dependencies;

/*
 * Options (webpack --env ...):
 *
 *   bff=<url>     Development against a running UniversalBFF (e.g. the UShell.DemoApp on http://localhost:5300):
 *                 the dev server serves the shell and proxies everything that belongs to the BFF
 *                 (portfolio, module.json, module UIs and APIs, OAuth endpoints). Same origin, no CORS,
 *                 the logon redirect returns to the dev server.
 *
 *   localLibs     Use the TypeScript sources of the sibling repositories instead of the npm packages:
 *                   ../../UShell.CommonComponents.JS/src   (ushell-common-components)
 *                   ../../UShell.ModuleBase.JS/src         (ushell-modulebase)
 *                 Changes there are picked up by hot reload, no separate build or 'npm link' needed.
 *
 *   npm run start:demo   =  both, against http://localhost:5300
 */
module.exports = (env = {}) => {
  const bffUrl = env.bff;
  const useLocalLibs = !!env.localLibs;

  const commonComponentsRoot = path.resolve(__dirname, "../../UShell.CommonComponents.JS");
  const moduleBaseRoot = path.resolve(__dirname, "../../UShell.ModuleBase.JS");

  if (useLocalLibs) {
    // read by tailwind.config.js: the classes used in the CommonComponents sources must be generated too
    process.env.USHELL_TAILWIND_EXTRA_CONTENT = path.join(commonComponentsRoot, "src/**/*.{js,ts,jsx,tsx}");
  }

  const sharedDeps = { ...deps };
  if (useLocalLibs) {
    // resolved from source (see alias); sharing them would compare against the npm versions
    delete sharedDeps["ushell-common-components"];
    delete sharedDeps["ushell-modulebase"];
  }

  return {
    output: {
      publicPath: "",
    },
    devServer: {
      port: 3000,
      // workspace routes contain dots (e.g. '/depot.Customers'), so they must not be treated as files
      historyApiFallback: { disableDotRule: true },
      client: { overlay: { errors: true, warnings: false } },
      proxy: bffUrl
        ? [
            {
              context: (pathname) => isBffPath(pathname),
              target: bffUrl,
              changeOrigin: true,
              secure: false,
            },
          ]
        : undefined,
    },
    module: {
      rules: [
        {
          test: /\.(js|jsx)$/,
          exclude: /node_modules/,
          use: {
            loader: "babel-loader",
          },
        },
        ...(useLocalLibs
          ? [
              {
                test: /\.(tsx|ts)?$/,
                include: [path.join(commonComponentsRoot, "src"), path.join(moduleBaseRoot, "src")],
                use: {
                  loader: "ts-loader",
                  // the libraries are type-checked by their own builds (different tsconfig)
                  options: { transpileOnly: true, onlyCompileBundledFiles: true },
                },
              },
            ]
          : []),
        {
          test: /\.(tsx|ts)?$/,
          exclude: [/node_modules/, commonComponentsRoot, moduleBaseRoot],
          use: "ts-loader",
        },
        {
          test: /\.css$/i,
          use: [
            "style-loader",
            "css-loader",
            {
              loader: "postcss-loader",
              // always the shell's config, also for css files of the local libraries
              options: { postcssOptions: { config: path.resolve(__dirname, "postcss.config.js") } },
            },
          ],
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
      new ModuleFederationPlugin({
        name: "ushell",
        filename: "remoteEntry.js",
        remotes: {},
        exposes: {},
        shared: {
          ...sharedDeps,
          react: {
            singleton: true,
            requiredVersion: deps.react,
          },
          "react-dom": {
            singleton: true,
            requiredVersion: deps["react-dom"],
          },
        },
      }),
      new HtmlWebpackPlugin({
        template: "./src/index.html",
        // against a BFF the portfolio is served (proxied) from the root, as UniversalBFF does it
        portfolioLocation: bffUrl ? "/" : "http://localhost:55702/portfolio",
      }),
    ],
  };
};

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
