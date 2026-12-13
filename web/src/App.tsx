import { RelayEnvironmentProvider } from "react-relay";
import type { IEnvironment } from "relay-runtime";
import { StrictMode, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";

interface AppProps {
  environment: IEnvironment;
  children: ReactNode;
}

export function App({ environment, children }: AppProps) {
  return (
    <ErrorBoundary>
      <RelayEnvironmentProvider environment={environment}>
        <StrictMode>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </StrictMode>
      </RelayEnvironmentProvider>
    </ErrorBoundary>
  );
}
