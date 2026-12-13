/**
 * @generated SignedSource<<139aaf89c005d2650f105b823e820203>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type GalleryBulkActionsEnqueueMutation$variables = {
  ids: ReadonlyArray<string>;
};
export type GalleryBulkActionsEnqueueMutation$data = {
  readonly enqueueAlbums: {
    readonly enqueuedIds: ReadonlyArray<string>;
    readonly skippedIds: ReadonlyArray<string>;
  };
};
export type GalleryBulkActionsEnqueueMutation = {
  response: GalleryBulkActionsEnqueueMutation$data;
  variables: GalleryBulkActionsEnqueueMutation$variables;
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
    "name": "GalleryBulkActionsEnqueueMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "GalleryBulkActionsEnqueueMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "d70f574bb1b2d2ba2d2e1fb3bc157694",
    "id": null,
    "metadata": {},
    "name": "GalleryBulkActionsEnqueueMutation",
    "operationKind": "mutation",
    "text": "mutation GalleryBulkActionsEnqueueMutation(\n  $ids: [String!]!\n) {\n  enqueueAlbums(ids: $ids) {\n    enqueuedIds\n    skippedIds\n  }\n}\n"
  }
};
})();

(node as any).hash = "7eeb69f1fddc1f068a0df985f18b504a";

export default node;
