/**
 * @generated SignedSource<<24c284802a4037854965c4e31debc9bb>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type AlbumBrowseRandomAlbumQuery$variables = {
  excludeIds?: ReadonlyArray<string> | null | undefined;
};
export type AlbumBrowseRandomAlbumQuery$data = {
  readonly randomAlbum: {
    readonly id: string;
  };
};
export type AlbumBrowseRandomAlbumQuery = {
  response: AlbumBrowseRandomAlbumQuery$data;
  variables: AlbumBrowseRandomAlbumQuery$variables;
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
    "name": "AlbumBrowseRandomAlbumQuery",
    "selections": (v1/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "AlbumBrowseRandomAlbumQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "fe48d1d3e1bb31efd1914faa55058403",
    "id": null,
    "metadata": {},
    "name": "AlbumBrowseRandomAlbumQuery",
    "operationKind": "query",
    "text": "query AlbumBrowseRandomAlbumQuery(\n  $excludeIds: [String!]\n) {\n  randomAlbum(excludeIds: $excludeIds) {\n    id\n  }\n}\n"
  }
};
})();

(node as any).hash = "4b64f0d438c770de94d2c045e72e46ba";

export default node;
