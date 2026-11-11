import React from "react";
import { createRoot } from "react-dom/client";
import { MainVillageApp } from "./MainVillageApp.tsx";
import { canonicalTownLink } from "./townRoute.ts";
import "./styles.css";

const canonical=canonicalTownLink(new URL(location.href));
if(canonical)location.replace(canonical);
else createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <div className="product-demo"><section className="product-town"><MainVillageApp /></section></div>
  </React.StrictMode>,
);
