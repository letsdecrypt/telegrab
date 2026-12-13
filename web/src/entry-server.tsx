import { Suspense } from "react";
import { renderToPipeableStream } from "react-dom/server";
import {
  RouterProvider,
  createRouter,
  createMemoryHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { App } from "./App";
import { createRelayServerEnvironment } from "./relay/RelayServerEnvironment";
import type { PipeableStream } from "react-dom/server";

function ShellFallback() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="animate-pulse text-muted-foreground">Loading...</div>
    </div>
  );
}

export async function render(url: string) {
  const relayEnvironment = createRelayServerEnvironment();

  const memoryHistory = createMemoryHistory({
    initialEntries: [url],
  });
  const router = createRouter({ routeTree, history: memoryHistory });

  // Load route data before rendering
  await router.load();

  const stream: PipeableStream = renderToPipeableStream(
    <App environment={relayEnvironment}>
      <Suspense fallback={<ShellFallback />}>
        <RouterProvider router={router} />
      </Suspense>
    </App>,
    {
      bootstrapModules: ["/src/entry-client.tsx"],
      onShellReady() {
        // Shell is ready — caller pipes to response.
      },
      onShellError(error) {
        console.error("Shell error:", error);
      },
      onError(error) {
        console.error("SSR error:", error);
      },
    },
  );

  return { stream, relayEnvironment };
}
