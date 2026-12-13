/**
 * @generated SignedSource<<6c250277d87f8b67daa22cae22dcb5b4>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type BatchTagMutation$variables = {
  add: boolean;
  albumIds: ReadonlyArray<string>;
  tagIds: ReadonlyArray<string>;
};
export type BatchTagMutation$data = {
  readonly batchTagAlbums: {
    readonly affectedAlbums: number;
    readonly changedAssociations: number;
  };
};
export type BatchTagMutation = {
  response: BatchTagMutation$data;
  variables: BatchTagMutation$variables;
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
    "name": "BatchTagMutation",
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
    "name": "BatchTagMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "16719d7ad3daeccb1e4265184863b074",
    "id": null,
    "metadata": {},
    "name": "BatchTagMutation",
    "operationKind": "mutation",
    "text": "mutation BatchTagMutation(\n  $albumIds: [ID!]!\n  $tagIds: [ID!]!\n  $add: Boolean!\n) {\n  batchTagAlbums(albumIds: $albumIds, tagIds: $tagIds, add: $add) {\n    affectedAlbums\n    changedAssociations\n  }\n}\n"
  }
};
})();

(node as any).hash = "70c5f5a7ee0cf1fb8b59b4dafa5e898b";

export default node;
