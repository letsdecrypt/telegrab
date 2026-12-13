/**
 * @generated SignedSource<<f0a0b1409727b02841fc7a7dbe59bf65>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type DuplicatesDeleteMutation$variables = {
  ids: ReadonlyArray<string>;
};
export type DuplicatesDeleteMutation$data = {
  readonly deleteAlbums: {
    readonly deletedIds: ReadonlyArray<string>;
    readonly missingIds: ReadonlyArray<string>;
  };
};
export type DuplicatesDeleteMutation = {
  response: DuplicatesDeleteMutation$data;
  variables: DuplicatesDeleteMutation$variables;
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
    "name": "DuplicatesDeleteMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "DuplicatesDeleteMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "e704d1e28718cb3602c0eece6af6e248",
    "id": null,
    "metadata": {},
    "name": "DuplicatesDeleteMutation",
    "operationKind": "mutation",
    "text": "mutation DuplicatesDeleteMutation(\n  $ids: [String!]!\n) {\n  deleteAlbums(ids: $ids) {\n    deletedIds\n    missingIds\n  }\n}\n"
  }
};
})();

(node as any).hash = "11f1cb3d8ec062663d6aa8dd22bff370";

export default node;
