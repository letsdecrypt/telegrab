import { enableMapSet } from "immer";
import { RelayEnvironmentProvider } from "react-relay";
import { RelayEnvironment } from "./relay/RelayEnvironment";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createHashHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";

// Enable Map and Set support for immer before any store is created
enableMapSet();

const hashHistory = createHashHistory();
const router = createRouter({ routeTree, history: hashHistory });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <RelayEnvironmentProvider environment={RelayEnvironment}>
      <StrictMode>
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors closeButton />
      </StrictMode>
    </RelayEnvironmentProvider>
  </ErrorBoundary>,
);
