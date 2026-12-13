/**
 * @generated SignedSource<<4a0638e3351881aa3e229b003fac1a01>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type GalleryFilterPanelTagsQuery$variables = Record<PropertyKey, never>;
export type GalleryFilterPanelTagsQuery$data = {
  readonly tags: ReadonlyArray<{
    readonly albumCount: number;
    readonly id: string;
    readonly name: string;
  }>;
};
export type GalleryFilterPanelTagsQuery = {
  response: GalleryFilterPanelTagsQuery$data;
  variables: GalleryFilterPanelTagsQuery$variables;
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
    "name": "GalleryFilterPanelTagsQuery",
    "selections": (v0/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "GalleryFilterPanelTagsQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "c033ca760eecc9544f0ab90724700aa3",
    "id": null,
    "metadata": {},
    "name": "GalleryFilterPanelTagsQuery",
    "operationKind": "query",
    "text": "query GalleryFilterPanelTagsQuery {\n  tags {\n    id\n    name\n    albumCount\n  }\n}\n"
  }
};
})();

(node as any).hash = "b9d6f49c9a67ab1e8012f938e49257be";

export default node;
