import { enableMapSet } from "immer";
import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createBrowserHistory,
} from "@tanstack/react-router";
import { RecordSource, Store } from "relay-runtime";
import { routeTree } from "./routeTree.gen";
import { App } from "./App";
import { createRelayEnvironment } from "./relay/RelayEnvironment";

// Enable Map and Set support for immer before any store is created
enableMapSet();

const browserHistory = createBrowserHistory();
const router = createRouter({ routeTree, history: browserHistory });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// Hydrate Relay store from server-rendered data.
// The server may only have client:root due to Relay's GC during SSR,
// but that's fine — useLazyLoadQuery will re-fetch data on the client.
const relayStore = new Store(
  RecordSource.create(
    ((window as unknown as { __RELAY_DATA__?: Record<string, unknown> })
      .__RELAY_DATA__ ?? {}) as Parameters<typeof RecordSource.create>[0],
  ),
);
const relayEnvironment = createRelayEnvironment(relayStore);

hydrateRoot(
  document.getElementById("root")!,
  <StrictMode>
    <App environment={relayEnvironment}>
      <RouterProvider router={router} />
    </App>
  </StrictMode>,
  {
    onRecoverableError: (error) => {
      // Log recoverable hydration errors but don't crash
      console.warn("[Hydration]", error);
    },
  },
);
