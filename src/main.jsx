import React from "react";
import { createRoot } from "react-dom/client";
import { MainVillageApp } from "./MainVillageApp.tsx";
import { App } from "./App.tsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {new URLSearchParams(location.search).get("sample") === "main-village" ? <MainVillageApp /> : <App />}
  </React.StrictMode>,
);
