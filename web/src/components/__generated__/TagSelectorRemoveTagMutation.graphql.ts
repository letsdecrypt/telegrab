/**
 * @generated SignedSource<<c369c6c0fe6b2d41ed23b712842817bc>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagSelectorRemoveTagMutation$variables = {
  albumId: string;
  tagId: string;
};
export type TagSelectorRemoveTagMutation$data = {
  readonly removeTagFromAlbum: {
    readonly removedTagId: string;
  };
};
export type TagSelectorRemoveTagMutation = {
  response: TagSelectorRemoveTagMutation$data;
  variables: TagSelectorRemoveTagMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "albumId"
  },
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "tagId"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "fields": [
          {
            "kind": "Variable",
            "name": "albumId",
            "variableName": "albumId"
          },
          {
            "kind": "Variable",
            "name": "tagId",
            "variableName": "tagId"
          }
        ],
        "kind": "ObjectValue",
        "name": "input"
      }
    ],
    "concreteType": "RemoveTagFromAlbumPayload",
    "kind": "LinkedField",
    "name": "removeTagFromAlbum",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "removedTagId",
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
    "name": "TagSelectorRemoveTagMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "TagSelectorRemoveTagMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "32ddea2763152d88559b5f5fad18e500",
    "id": null,
    "metadata": {},
    "name": "TagSelectorRemoveTagMutation",
    "operationKind": "mutation",
    "text": "mutation TagSelectorRemoveTagMutation(\n  $albumId: String!\n  $tagId: String!\n) {\n  removeTagFromAlbum(input: {albumId: $albumId, tagId: $tagId}) {\n    removedTagId\n  }\n}\n"
  }
};
})();

(node as any).hash = "d05ab964bd6c23310f3f1197f4479bfa";

export default node;
