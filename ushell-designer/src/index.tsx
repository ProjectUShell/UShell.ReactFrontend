import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { HttpDesignerStore } from "./store/HttpDesignerStore";
import "./styles/designer.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App store={new HttpDesignerStore()} />
  </React.StrictMode>,
);
