/**
 * @generated SignedSource<<e55f939313d11fa670855c6e1e39cca5>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type GalleryBulkActionsTagSearchQuery$variables = {
  first?: number | null | undefined;
  keyword?: string | null | undefined;
};
export type GalleryBulkActionsTagSearchQuery$data = {
  readonly tagSearch: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
  }>;
};
export type GalleryBulkActionsTagSearchQuery = {
  response: GalleryBulkActionsTagSearchQuery$data;
  variables: GalleryBulkActionsTagSearchQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "first"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "keyword"
},
v2 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "first",
        "variableName": "first"
      },
      {
        "kind": "Variable",
        "name": "keyword",
        "variableName": "keyword"
      }
    ],
    "concreteType": "Tag",
    "kind": "LinkedField",
    "name": "tagSearch",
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
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "GalleryBulkActionsTagSearchQuery",
    "selections": (v2/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "GalleryBulkActionsTagSearchQuery",
    "selections": (v2/*:: as any*/)
  },
  "params": {
    "cacheID": "25f3441bf5e738eb9fa7073a12b8964a",
    "id": null,
    "metadata": {},
    "name": "GalleryBulkActionsTagSearchQuery",
    "operationKind": "query",
    "text": "query GalleryBulkActionsTagSearchQuery(\n  $keyword: String\n  $first: Int\n) {\n  tagSearch(keyword: $keyword, first: $first) {\n    id\n    name\n  }\n}\n"
  }
};
})();

(node as any).hash = "740e54ca75d9eec849c673d53112faea";

export default node;
