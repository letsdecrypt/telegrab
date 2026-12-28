import {
  Environment,
  type FetchFunction,
  Network,
  Observable,
  RecordSource,
  Store,
  type SubscribeFunction,
} from "relay-runtime";
import { createClient, type Client } from "graphql-ws";
import { adminTokenHeaders } from "@/stores/adminTokenStore";
import { toast } from "@/lib/notify";

// Throttle unauthorized toasts so a burst of mutations alerts once
let lastUnauthorizedToastAt = 0;

let wsClient: Client | null = null;

function getWsClient() {
  if (!wsClient) {
    wsClient = createClient({
      url: generateWsUrl("/graphql/ws"),
      keepAlive: 10_000,
      retryAttempts: Infinity,
      retryWait: (retries) =>
        new Promise((resolve) =>
          setTimeout(resolve, Math.min(1000 * 2 ** retries, 30_000)),
        ),
      shouldRetry: () => true,
    });
  }
  return wsClient;
}

function generateWsUrl(suffix: string) {
  const host = location.host;
  const protocol = location.protocol;
  return protocol === "https:"
    ? `wss://${host}${suffix}`
    : `ws://${host}${suffix}`;
}

const HTTP_ENDPOINT = "/graphql";

const fetchFn: FetchFunction = async (request, variables) => {
  const resp = await fetch(HTTP_ENDPOINT, {
    method: "POST",
    headers: {
      Accept:
        "application/graphql-response+json; charset=utf-8, application/json; charset=utf-8",
      "Content-Type": "application/json",
      ...adminTokenHeaders(),
    },
    body: JSON.stringify({
      query: request.text,
      variables,
    }),
  });

  if (!resp.ok) {
    throw new Error(`Network error: ${resp.status} ${resp.statusText}`);
  }

  const json = await resp.json();
  if (
    Array.isArray(json?.errors) &&
    json.errors.some(
      (e: { extensions?: { code?: string } }) =>
        e?.extensions?.code === "UNAUTHORIZED",
    ) &&
    Date.now() - lastUnauthorizedToastAt > 10_000
  ) {
    lastUnauthorizedToastAt = Date.now();
    toast.error("Unauthorized: set the admin token in Settings");
  }

  return json;
};

const subscribeFn: SubscribeFunction = (operation, variables) => {
  return Observable.create<never>((sink) => {
    return getWsClient().subscribe(
      {
        operationName: operation.name,
        query: operation.text!,
        variables,
      },
      sink,
    );
  });
};

export function createRelayEnvironment(store?: Store) {
  return new Environment({
    network: Network.create(fetchFn, subscribeFn),
    store: store ?? new Store(new RecordSource()),
  });
}

export const RelayEnvironment = createRelayEnvironment();
