import { RelayEnvironmentProvider } from "react-relay";
import type { IEnvironment } from "relay-runtime";
import { StrictMode, type ReactNode } from "react";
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
        </StrictMode>
      </RelayEnvironmentProvider>
    </ErrorBoundary>
  );
}
