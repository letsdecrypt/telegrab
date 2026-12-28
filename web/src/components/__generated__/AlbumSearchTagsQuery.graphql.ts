/**
 * @generated SignedSource<<441a40f3db46d525ced6c6e03c198c57>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type AlbumSearchTagsQuery$variables = Record<PropertyKey, never>;
export type AlbumSearchTagsQuery$data = {
  readonly tags: ReadonlyArray<{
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
    "cacheID": "e516eb6c0e143bb90fd96161a752fd93",
    "id": null,
    "metadata": {},
    "name": "AlbumSearchTagsQuery",
    "operationKind": "query",
    "text": "query AlbumSearchTagsQuery {\n  tags {\n    id\n    name\n  }\n}\n"
  }
};
})();

(node as any).hash = "297514964a424cff0038166e777f9237";

export default node;
