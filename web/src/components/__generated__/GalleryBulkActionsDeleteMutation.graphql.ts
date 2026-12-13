/**
 * @generated SignedSource<<0a8dac70fb9a6d05e54c18c0900fa24d>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type GalleryBulkActionsDeleteMutation$variables = {
  ids: ReadonlyArray<string>;
};
export type GalleryBulkActionsDeleteMutation$data = {
  readonly deleteAlbums: {
    readonly deletedIds: ReadonlyArray<string>;
    readonly missingIds: ReadonlyArray<string>;
  };
};
export type GalleryBulkActionsDeleteMutation = {
  response: GalleryBulkActionsDeleteMutation$data;
  variables: GalleryBulkActionsDeleteMutation$variables;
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
    "name": "GalleryBulkActionsDeleteMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "GalleryBulkActionsDeleteMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "42018c6dff947d4c46f9126693f501a0",
    "id": null,
    "metadata": {},
    "name": "GalleryBulkActionsDeleteMutation",
    "operationKind": "mutation",
    "text": "mutation GalleryBulkActionsDeleteMutation(\n  $ids: [String!]!\n) {\n  deleteAlbums(ids: $ids) {\n    deletedIds\n    missingIds\n  }\n}\n"
  }
};
})();

(node as any).hash = "6ed2f5aef6c237c9dda0d7624c41da89";

export default node;
