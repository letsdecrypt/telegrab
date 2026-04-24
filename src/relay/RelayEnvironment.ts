import {
  Environment,
  type FetchFunction,
  Network,
  Observable,
  RecordSource,
  Store,
  type SubscribeFunction,
} from "relay-runtime";
import { createClient } from "graphql-ws";

function generateWsUrl(suffix: string) {
  const host = location.host;
  const protocol = location.protocol;
  let wsUrl = "";
  if (protocol === "https:") {
    wsUrl += `wss://${host}`;
  } else {
    wsUrl += `ws://${host}`;
  }
  wsUrl += suffix;

  return wsUrl;
}

const wsClient = createClient({
  url: generateWsUrl("/graphql/ws"),
  keepAlive: 10_000,
  // Never give up reconnecting. When the socket dies (mobile browser suspend,
  // desktop tab throttling, network flap), graphql-ws will retry with
  // exponential backoff and — critically — re-subscribe ALL active Relay
  // subscriptions on the new socket, piping data through the original sinks.
  retryAttempts: Infinity,
  retryWait: (retries) =>
    new Promise((resolve) =>
      setTimeout(resolve, Math.min(1000 * 2 ** retries, 30_000)),
    ),
  // Retry on every close event / error, not just abnormal closures.
  // Default only retries on CloseEvent; we also want to retry on network
  // errors that don't produce a CloseEvent (e.g. DNS failure on wake).
  shouldRetry: () => true,
});

const HTTP_ENDPOINT = "/graphql";

const fetchFn: FetchFunction = async (request, variables) => {
  const resp = await fetch(HTTP_ENDPOINT, {
    method: "POST",
    headers: {
      Accept:
        "application/graphql-response+json; charset=utf-8, application/json; charset=utf-8",
      "Content-Type": "application/json",
      // <-- Additional headers like 'Authorization' would go here
    },
    body: JSON.stringify({
      query: request.text, // <-- The GraphQL document composed by Relay
      variables,
    }),
  });

  if (!resp.ok) {
    throw new Error(`Network error: ${resp.status} ${resp.statusText}`);
  }

  return await resp.json();
};

const subscribeFn: SubscribeFunction = (operation, variables) => {
  return Observable.create<never>((sink) => {
    return wsClient.subscribe(
      {
        operationName: operation.name,
        query: operation.text!,
        variables,
      },
      sink,
    );
  });
};

function createRelayEnvironment() {
  return new Environment({
    network: Network.create(fetchFn, subscribeFn),
    store: new Store(new RecordSource()),
  });
}

export const RelayEnvironment = createRelayEnvironment();
