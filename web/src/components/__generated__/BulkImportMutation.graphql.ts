/**
 * @generated SignedSource<<1f7e527a4b5b98f28bfe0cae93727e10>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type BulkImportMutation$variables = {
  enqueue?: boolean | null | undefined;
  urls: ReadonlyArray<string>;
};
export type BulkImportMutation$data = {
  readonly addAlbums: {
    readonly added: ReadonlyArray<{
      readonly albumId: number;
      readonly id: string;
      readonly url: string;
    }>;
    readonly clientMutationId: string | null | undefined;
    readonly duplicated: ReadonlyArray<{
      readonly albumId: number;
      readonly id: string;
      readonly url: string;
    }>;
    readonly errors: ReadonlyArray<string>;
  };
};
export type BulkImportMutation = {
  response: BulkImportMutation$data;
  variables: BulkImportMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "enqueue"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "urls"
},
v2 = [
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "id",
    "storageKey": null
  },
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "albumId",
    "storageKey": null
  },
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "url",
    "storageKey": null
  }
],
v3 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "enqueue",
        "variableName": "enqueue"
      },
      {
        "kind": "Variable",
        "name": "urls",
        "variableName": "urls"
      }
    ],
    "concreteType": "AddAlbumsPayload",
    "kind": "LinkedField",
    "name": "addAlbums",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Album",
        "kind": "LinkedField",
        "name": "added",
        "plural": true,
        "selections": (v2/*:: as any*/),
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "concreteType": "Album",
        "kind": "LinkedField",
        "name": "duplicated",
        "plural": true,
        "selections": (v2/*:: as any*/),
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "errors",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "clientMutationId",
        "storageKey": null
      }
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "BulkImportMutation",
    "selections": (v3/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "BulkImportMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "116cc3e78afaf1d14f29bdd6185b2f27",
    "id": null,
    "metadata": {},
    "name": "BulkImportMutation",
    "operationKind": "mutation",
    "text": "mutation BulkImportMutation(\n  $urls: [String!]!\n  $enqueue: Boolean\n) {\n  addAlbums(urls: $urls, enqueue: $enqueue) {\n    added {\n      id\n      albumId\n      url\n    }\n    duplicated {\n      id\n      albumId\n      url\n    }\n    errors\n    clientMutationId\n  }\n}\n"
  }
};
})();

(node as any).hash = "a640920293af3747e2db235f2620cb14";

export default node;
