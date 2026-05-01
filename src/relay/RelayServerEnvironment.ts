import {
  Environment,
  type FetchFunction,
  Network,
  RecordSource,
  Store,
} from "relay-runtime";

const SERVER_GRAPHQL_ENDPOINT =
  process.env.GRAPHQL_ENDPOINT || "https://telegrab.o0x0o.cn/graphql";

const serverFetchFn: FetchFunction = async (request, variables) => {
  try {
    const resp = await fetch(SERVER_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Accept:
          "application/graphql-response+json; charset=utf-8, application/json; charset=utf-8",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: request.text,
        variables,
      }),
    });

    if (!resp.ok) {
      console.error(`Server fetch error: ${resp.status} ${resp.statusText}`);
      return {
        data: null,
        errors: [{ message: `Server fetch error: ${resp.status}` }],
      };
    }

    return await resp.json();
  } catch (err) {
    console.error(`Server fetch failed: ${(err as Error).message}`);
    return {
      data: null,
      errors: [{ message: `Server fetch failed: ${(err as Error).message}` }],
    };
  }
};

export function createRelayServerEnvironment() {
  const recordSource = new RecordSource();
  // Disable GC on the server: provide a no-op gcScheduler so records are
  // never garbage collected during SSR. This ensures all fetched records
  // are preserved for serialization to the client for hydration.
  const store = new Store(recordSource, {
    gcScheduler: () => {
      // No-op: never schedule GC on the server
    },
  });

  return new Environment({
    network: Network.create(serverFetchFn),
    store,
    isServer: true,
  });
}
