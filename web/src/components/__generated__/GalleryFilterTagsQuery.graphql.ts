/**
 * @generated SignedSource<<d7443e52701f2fa625b961bbd7e74240>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type GalleryFilterTagsQuery$variables = Record<PropertyKey, never>;
export type GalleryFilterTagsQuery$data = {
  readonly tags: ReadonlyArray<{
    readonly albumCount: number;
    readonly id: string;
    readonly name: string;
  }>;
};
export type GalleryFilterTagsQuery = {
  response: GalleryFilterTagsQuery$data;
  variables: GalleryFilterTagsQuery$variables;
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
    "name": "GalleryFilterTagsQuery",
    "selections": (v0/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "GalleryFilterTagsQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "1033f4aad1faa1a34104d29f0d828320",
    "id": null,
    "metadata": {},
    "name": "GalleryFilterTagsQuery",
    "operationKind": "query",
    "text": "query GalleryFilterTagsQuery {\n  tags {\n    id\n    name\n    albumCount\n  }\n}\n"
  }
};
})();

(node as any).hash = "0c756dc6250d20ef12e3dc01fe43f5e6";

export default node;
