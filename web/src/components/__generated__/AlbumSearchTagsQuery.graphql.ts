/**
 * @generated SignedSource<<3be1c691b15281b5a65ff40af7c9f099>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type AlbumSearchTagsQuery$variables = Record<PropertyKey, never>;
export type AlbumSearchTagsQuery$data = {
  readonly tags: ReadonlyArray<{
    readonly albumCount: number;
    readonly id: string;
    readonly name: string;
  }>;
};
export type AlbumSearchTagsQuery = {
  response: AlbumSearchTagsQuery$data;
  variables: AlbumSearchTagsQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "Tag",
    "kind": "LinkedField",
    "name": "tags",
    "plural": true,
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
];
return {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "AlbumSearchTagsQuery",
    "selections": (v0/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "AlbumSearchTagsQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "66d5cc19aca277f59bbb4420613fa06a",
    "id": null,
    "metadata": {},
    "name": "AlbumSearchTagsQuery",
    "operationKind": "query",
    "text": "query AlbumSearchTagsQuery {\n  tags {\n    id\n    name\n    albumCount\n  }\n}\n"
  }
};
})();

(node as any).hash = "e0ea6635ed217d993a1226307d71ea9e";

export default node;
