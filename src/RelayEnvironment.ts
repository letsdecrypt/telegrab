import {
    Environment,
    type FetchFunction,
    Network,
    Observable,
    RecordSource,
    Store,
    type SubscribeFunction,
} from "relay-runtime";
import {createClient} from 'graphql-ws';


function generateWsUrl(suffix: string) {
    const host = location.host;
    const port = location.port;
    const protocal = location.protocol;
    let wsUrl = '';
    if (protocal === 'https') {
        wsUrl += `wss://${host}`;
    } else {
        wsUrl += `ws://${host}`;
    }
    if (port) {
        wsUrl += `:${port}`
    }
    wsUrl += suffix;

    return wsUrl;
}

const wsClient = createClient({
    url: generateWsUrl("/graphql/ws"),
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

    return await resp.json();
};

const subscribeFn: SubscribeFunction = (operation, variables) => {
    return Observable.create((sink) => {
        return wsClient.subscribe(
            {
                operationName: operation.name,
                query: operation.text!,
                variables,
            },
            sink,
        );
    });
}

function createRelayEnvironment() {
    return new Environment({
        network: Network.create(fetchFn, subscribeFn),
        store: new Store(new RecordSource()),
    });
}

export const RelayEnvironment = createRelayEnvironment();
