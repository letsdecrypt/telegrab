/**
 * @generated SignedSource<<00173ba0d41c30dd038c81efe6c0956f>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type HeaderRandomAlbumQuery$variables = Record<PropertyKey, never>;
export type HeaderRandomAlbumQuery$data = {
  readonly randomAlbum: {
    readonly id: string;
  };
};
export type HeaderRandomAlbumQuery = {
  response: HeaderRandomAlbumQuery$data;
  variables: HeaderRandomAlbumQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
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
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "HeaderRandomAlbumQuery",
    "selections": (v0/*: any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "HeaderRandomAlbumQuery",
    "selections": (v0/*: any*/)
  },
  "params": {
    "cacheID": "c51731f06fca7d96b55724f3bf0c2220",
    "id": null,
    "metadata": {},
    "name": "HeaderRandomAlbumQuery",
    "operationKind": "query",
    "text": "query HeaderRandomAlbumQuery {\n  randomAlbum {\n    id\n  }\n}\n"
  }
};
})();

(node as any).hash = "ca2eb0042bf60f4e0447cb0dd3e69781";

export default node;
