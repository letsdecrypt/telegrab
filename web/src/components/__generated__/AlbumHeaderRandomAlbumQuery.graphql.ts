/**
 * @generated SignedSource<<889946698cfb940668478ff83d2f5946>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type AlbumHeaderRandomAlbumQuery$variables = {
  excludeIds?: ReadonlyArray<string> | null | undefined;
};
export type AlbumHeaderRandomAlbumQuery$data = {
  readonly randomAlbum: {
    readonly id: string;
  };
};
export type AlbumHeaderRandomAlbumQuery = {
  response: AlbumHeaderRandomAlbumQuery$data;
  variables: AlbumHeaderRandomAlbumQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "excludeIds"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "excludeIds",
        "variableName": "excludeIds"
      }
    ],
    "concreteType": "Album",
    "kind": "LinkedField",
    "name": "randomAlbum",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "id",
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
    "name": "AlbumHeaderRandomAlbumQuery",
    "selections": (v1/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "AlbumHeaderRandomAlbumQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "e99f8e49d5bf56da84e6b411cb342e08",
    "id": null,
    "metadata": {},
    "name": "AlbumHeaderRandomAlbumQuery",
    "operationKind": "query",
    "text": "query AlbumHeaderRandomAlbumQuery(\n  $excludeIds: [String!]\n) {\n  randomAlbum(excludeIds: $excludeIds) {\n    id\n  }\n}\n"
  }
};
})();

(node as any).hash = "fe5fb79a2cb5e901d311c3da2ed37d6d";

export default node;
