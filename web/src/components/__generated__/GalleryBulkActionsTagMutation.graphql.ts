/**
 * @generated SignedSource<<362fc8d3b70405630ef7ffe5ebbafd07>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type GalleryBulkActionsTagMutation$variables = {
  add: boolean;
  albumIds: ReadonlyArray<string>;
  tagIds: ReadonlyArray<string>;
};
export type GalleryBulkActionsTagMutation$data = {
  readonly batchTagAlbums: {
    readonly affectedAlbums: number;
    readonly changedAssociations: number;
  };
};
export type GalleryBulkActionsTagMutation = {
  response: GalleryBulkActionsTagMutation$data;
  variables: GalleryBulkActionsTagMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "add"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "albumIds"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "tagIds"
},
v3 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "add",
        "variableName": "add"
      },
      {
        "kind": "Variable",
        "name": "albumIds",
        "variableName": "albumIds"
      },
      {
        "kind": "Variable",
        "name": "tagIds",
        "variableName": "tagIds"
      }
    ],
    "concreteType": "BatchTagAlbumsPayload",
    "kind": "LinkedField",
    "name": "batchTagAlbums",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "affectedAlbums",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "changedAssociations",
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
      (v1/*:: as any*/),
      (v2/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "GalleryBulkActionsTagMutation",
    "selections": (v3/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v2/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "GalleryBulkActionsTagMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "f6461f7a4474e35bbc40bb8159f28cb7",
    "id": null,
    "metadata": {},
    "name": "GalleryBulkActionsTagMutation",
    "operationKind": "mutation",
    "text": "mutation GalleryBulkActionsTagMutation(\n  $albumIds: [ID!]!\n  $tagIds: [ID!]!\n  $add: Boolean!\n) {\n  batchTagAlbums(albumIds: $albumIds, tagIds: $tagIds, add: $add) {\n    affectedAlbums\n    changedAssociations\n  }\n}\n"
  }
};
})();

(node as any).hash = "a993814a04f2c5c2932067f9288af032";

export default node;
