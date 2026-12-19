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
 *   moduleDev=<key>@<url>[,<key>@<url>]
 *                 Serve the UI bundle of a module ('/{key}/ui/...') from its own webpack dev server
 *                 instead of the BFF (hot reload while developing the module), e.g.
 *                 --env moduleDev=showcase@http://localhost:3002
 *
 *   npm run start:demo   =  bff + localLibs, against http://localhost:5300
 */
module.exports = (env = {}) => {
  const bffUrl = env.bff;
  const useLocalLibs = !!env.localLibs;
  const moduleDevServers = String(env.moduleDev || "")
    .split(",")
    .filter((e) => e.includes("@"))
    .map((e) => {
      const [key, url] = [e.substring(0, e.indexOf("@")), e.substring(e.indexOf("@") + 1)];
      return { key, url };
    });

  const commonComponentsRoot = path.resolve(__dirname, "../../UShell.CommonComponents.JS");
  const moduleBaseRoot = path.resolve(__dirname, "../../UShell.ModuleBase.JS");

  if (useLocalLibs) {
    // read by tailwind.config.js: the classes used in the CommonComponents sources must be generated too
    process.env.USHELL_TAILWIND_EXTRA_CONTENT = path.join(commonComponentsRoot, "src/**/*.{js,ts,jsx,tsx}");
  }

  const sharedDeps = { ...deps };
  if (useLocalLibs) {
    // provided to the remote modules from source as well; announced with the version of the
    // installed npm package, so that the modules' requiredVersion ranges are still satisfied
    const localShare = (name, sourceIndex) => ({
      import: sourceIndex,
      singleton: true,
      requiredVersion: false,
      version: require(`./node_modules/${name}/package.json`).version,
    });
    sharedDeps["ushell-common-components"] = localShare(
      "ushell-common-components",
      path.join(commonComponentsRoot, "src/index.tsx"),
    );
    sharedDeps["ushell-modulebase"] = localShare("ushell-modulebase", path.join(moduleBaseRoot, "src/index.ts"));
  }

  return {
    // asynchronous boundary (import("./App")) required by module federation for shared modules
    entry: "./src/index.ts",
    output: {
      publicPath: "",
      // with localLibs the library sources are both shared modules and direct imports, which
      // yields two different chunks with the same (named) file name
      ...(useLocalLibs ? { chunkFilename: "[name].[contenthash:8].js" } : {}),
    },
    devServer: {
      port: 3000,
      // workspace routes contain dots (e.g. '/depot.Customers'), so they must not be treated as files
      historyApiFallback: { disableDotRule: true },
      client: { overlay: { errors: true, warnings: false } },
      proxy: bffUrl
        ? [
            ...moduleDevServers.map((m) => ({
              context: [`/${m.key}/ui/`],
              target: m.url,
              pathRewrite: { [`^/${m.key}/ui/`]: "/" },
              changeOrigin: true,
            })),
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
        // the libraries are type-checked by their own builds: transpile only, each with its own tsconfig
        ...(useLocalLibs
          ? [commonComponentsRoot, moduleBaseRoot].map((libRoot) => ({
              test: /\.(tsx|ts)?$/,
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
