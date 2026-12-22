const path = require("path");
const webpack = require("webpack");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const MinimizerPlugin = require("minimizer-webpack-plugin"); // comes with webpack
const { createApi, prepareFolder } = require("./server/api");

/*
 * Build and dev server of the U-Shell designer.
 *
 *   npm start                dev server on http://localhost:3020 with the sources of the
 *                            CommonComponents (sibling repository)
 *   npm run start:packages   the same with the npm package of the CommonComponents
 *
 * Options (webpack --env ...):
 *
 *   folder=<path>   folder with the JSON files the designer edits (default: ./workspace, filled with
 *                   example files when empty), e.g.
 *                   --env folder=../../UShell.DemoApp/dotnet/src/DemoApp.Host
 *   localLibs       TypeScript sources and theme of ../../UShell.CommonComponents.JS
 *
 * The files are read and written by the dev server itself (server/api.js), only for this machine.
 *
 *   npm run build            production build in dist/, runs at the root or below a path of a host
 *                            (the DemoApp serves it at /designer/ with the same file interface)
 */
module.exports = (env = {}, argv = {}) => {
  const isDevServer = !!env.WEBPACK_SERVE;
  const isProduction = argv.mode === "production";
  const useLocalLibs = !!env.localLibs;
  const folder = path.resolve(__dirname, env.folder || "workspace");
  const commonComponentsRoot = path.resolve(
    __dirname,
    "../../UShell.CommonComponents.JS",
  );

  return {
    entry: "./src/index.tsx",
    output: {
      path: path.resolve(__dirname, "dist"),
      // the build also runs below a path of a host (e.g. the DemoApp: /designer/)
      publicPath: isDevServer ? "/" : "auto",
      clean: true,
    },
    devtool: isProduction ? false : "eval-cheap-module-source-map",
    // terser: webpack's own JavaScript minifier (5.114) breaks the bundle
    optimization: {
      minimizer: [
        new MinimizerPlugin({ minify: MinimizerPlugin.terserMinify }),
      ],
    },
    devServer: isDevServer
      ? {
          port: 3020,
          historyApiFallback: true,
          client: { overlay: { errors: true, warnings: false } },
          setupMiddlewares: (middlewares) => {
            if (!env.folder) prepareFolder(folder);
            console.log("U-Shell designer edits the files in " + folder);
            middlewares.unshift({
              name: "designer-files",
              middleware: createApi(folder),
            });
            return middlewares;
          },
        }
      : undefined,
    module: {
      rules: [
        // the CommonComponents are type-checked by their own build: transpile only
        ...(useLocalLibs
          ? [
              {
                test: /\.tsx?$/,
                include: path.join(commonComponentsRoot, "src"),
                use: {
                  loader: "ts-loader",
                  options: {
                    instance: "commonComponents",
                    configFile: path.join(
                      commonComponentsRoot,
                      "tsconfig.json",
                    ),
                    transpileOnly: true,
                    onlyCompileBundledFiles: true,
                  },
                },
              },
            ]
          : []),
        {
          test: /\.tsx?$/,
          exclude: [/node_modules/, commonComponentsRoot],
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
      // the designer's node_modules first: one instance of react, also for the local library
      modules: [path.resolve(__dirname, "node_modules"), "node_modules"],
      alias: useLocalLibs
        ? {
            "ushell-common-components$": path.join(
              commonComponentsRoot,
              "src/index.tsx",
            ),
          }
        : {},
    },
    plugins: [
      ...(useLocalLibs
        ? [
            new webpack.NormalModuleReplacementPlugin(
              /styles[\\/]designer\.css$/,
              (r) => {
                r.request = r.request.replace(
                  /designer\.css$/,
                  "designer.local-libs.css",
                );
              },
            ),
          ]
        : []),
      new HtmlWebpackPlugin({ template: "./src/index.html" }),
    ],
  };
};
