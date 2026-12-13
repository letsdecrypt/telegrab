/**
 * @generated SignedSource<<148a8320566a07844726bc97d7a46112>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagSelectorAddTagMutation$variables = {
  albumId: string;
  tagId: string;
};
export type TagSelectorAddTagMutation$data = {
  readonly addTagToAlbum: {
    readonly tag: {
      readonly albumCount: number;
      readonly id: string;
      readonly name: string;
    };
  };
};
export type TagSelectorAddTagMutation = {
  response: TagSelectorAddTagMutation$data;
  variables: TagSelectorAddTagMutation$variables;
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
    "concreteType": "AddTagToAlbumPayload",
    "kind": "LinkedField",
    "name": "addTagToAlbum",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Tag",
        "kind": "LinkedField",
        "name": "tag",
        "plural": false,
        "selections": [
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
            "name": "name",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "albumCount",
            "storageKey": null
          }
        ],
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
    "name": "TagSelectorAddTagMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "TagSelectorAddTagMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "ae1ab23820044adf6f9ec60aad6aa037",
    "id": null,
    "metadata": {},
    "name": "TagSelectorAddTagMutation",
    "operationKind": "mutation",
    "text": "mutation TagSelectorAddTagMutation(\n  $albumId: String!\n  $tagId: String!\n) {\n  addTagToAlbum(input: {albumId: $albumId, tagId: $tagId}) {\n    tag {\n      id\n      name\n      albumCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "9dfd936f8c239378bfff0fa880e050b5";

export default node;
