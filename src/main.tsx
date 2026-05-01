import { enableMapSet } from "immer";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createBrowserHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { App } from "./App";
import { RelayEnvironment } from "./relay/RelayEnvironment";

// Enable Map and Set support for immer before any store is created
enableMapSet();

const browserHistory = createBrowserHistory();
const router = createRouter({ routeTree, history: browserHistory });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// CSR-only entry point (used by `pnpm dev:csr`)
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App environment={RelayEnvironment}>
      <RouterProvider router={router} />
    </App>
  </StrictMode>,
);
