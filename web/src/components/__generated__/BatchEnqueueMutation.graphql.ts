/**
 * @generated SignedSource<<2a5f460da20d08864db6810b9c92e8e7>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type BatchEnqueueMutation$variables = {
  ids: ReadonlyArray<string>;
};
export type BatchEnqueueMutation$data = {
  readonly enqueueAlbums: {
    readonly enqueuedIds: ReadonlyArray<string>;
    readonly skippedIds: ReadonlyArray<string>;
  };
};
export type BatchEnqueueMutation = {
  response: BatchEnqueueMutation$data;
  variables: BatchEnqueueMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "ids"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "ids",
        "variableName": "ids"
      }
    ],
    "concreteType": "EnqueueAlbumsPayload",
    "kind": "LinkedField",
    "name": "enqueueAlbums",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "enqueuedIds",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "skippedIds",
        "storageKey": null
      }
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "BatchEnqueueMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "BatchEnqueueMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "5f4113cdf1455078ebdb3258fee62521",
    "id": null,
    "metadata": {},
    "name": "BatchEnqueueMutation",
    "operationKind": "mutation",
    "text": "mutation BatchEnqueueMutation(\n  $ids: [String!]!\n) {\n  enqueueAlbums(ids: $ids) {\n    enqueuedIds\n    skippedIds\n  }\n}\n"
  }
};
})();

(node as any).hash = "68108b2c5d57a37f2e3c6893b7ea8de8";

export default node;
