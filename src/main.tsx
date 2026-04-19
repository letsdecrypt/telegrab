import { RelayEnvironmentProvider } from "react-relay";
import { RelayEnvironment } from "./relay/RelayEnvironment.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createHashHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

const hashHistory = createHashHistory();
const router = createRouter({ routeTree, history: hashHistory });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
  >
    <RelayEnvironmentProvider environment={RelayEnvironment}>
      <StrictMode>
                <RouterProvider router={router} />
                 <Toaster position="top-right" richColors closeButton />
      </StrictMode>
    </RelayEnvironmentProvider>
  </ThemeProvider>,
);
