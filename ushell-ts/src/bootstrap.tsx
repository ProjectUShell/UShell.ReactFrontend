import React from "react";
import * as ReactDOMClient from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import App from "./App";
import { PortfolioManager } from "./portfolio-handling/PortfolioManager";
import { pickBasePath } from "./basePath";

// globals used by hosting pages and embedded widgets (kept for compatibility)
const glob: any = globalThis;
Object.defineProperty(glob, "globalWorkspaceManager", {
  configurable: true,
  get: () => PortfolioManager.GetWorkspaceManager(),
});
glob.setAppScope = (x: any) => PortfolioManager.GetInstance().SetAppScope(x);

const router = createBrowserRouter(
  [
    {
      path: "/",
      children: [
        { path: "", element: <App></App> },
        { path: ":workspaceKey", element: <App></App> },
        { path: ":workspaceKey/:usecaseId", element: <App></App> },
      ],
    },
  ],
  { basename: pickBasePath() },
);

ReactDOMClient.createRoot(
  document.getElementById("root") as HTMLElement,
).render(<RouterProvider router={router} />);
