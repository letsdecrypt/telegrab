import "@animal-island/styles/animal.css";
import "./global.css";
import "./styles/animal-theme.css";
import { enableMapSet } from "immer";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createHashHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { App } from "./App";
import { RelayEnvironment } from "./relay/RelayEnvironment";

// Enable Map and Set support for immer before any store is created
enableMapSet();

const hashHistory = createHashHistory();
const router = createRouter({ routeTree, history: hashHistory });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// PWA: register the app-shell service worker in production builds only
// (dev keeps HMR semantics untouched).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("Service worker registration failed:", error);
    });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App environment={RelayEnvironment}>
      <RouterProvider router={router} />
    </App>
  </StrictMode>,
);