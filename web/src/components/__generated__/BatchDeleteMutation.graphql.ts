/**
 * @generated SignedSource<<c01f2f3910e5f1d28066ca9e1e1eb1ee>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type BatchDeleteMutation$variables = {
  ids: ReadonlyArray<string>;
};
export type BatchDeleteMutation$data = {
  readonly deleteAlbums: {
    readonly deletedIds: ReadonlyArray<string>;
    readonly missingIds: ReadonlyArray<string>;
  };
};
export type BatchDeleteMutation = {
  response: BatchDeleteMutation$data;
  variables: BatchDeleteMutation$variables;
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
    "concreteType": "DeleteAlbumsPayload",
    "kind": "LinkedField",
    "name": "deleteAlbums",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "deletedIds",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "missingIds",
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
    "name": "BatchDeleteMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "BatchDeleteMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "254e2129aa69cd12ec21b3e6094cd6ec",
    "id": null,
    "metadata": {},
    "name": "BatchDeleteMutation",
    "operationKind": "mutation",
    "text": "mutation BatchDeleteMutation(\n  $ids: [String!]!\n) {\n  deleteAlbums(ids: $ids) {\n    deletedIds\n    missingIds\n  }\n}\n"
  }
};
})();

(node as any).hash = "c05ce6874d536b4bc50df050c1c04bf9";

export default node;
