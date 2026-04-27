/**
 * @generated SignedSource<<a32378f5708eb9742aee5b7bcef9c240>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagSelectorSearchQuery$variables = {
  albumId?: string | null | undefined;
  first?: number | null | undefined;
  keyword?: string | null | undefined;
};
export type TagSelectorSearchQuery$data = {
  readonly tagSearch: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
  }>;
};
export type TagSelectorSearchQuery = {
  response: TagSelectorSearchQuery$data;
  variables: TagSelectorSearchQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "albumId"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "first"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "keyword"
},
v3 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "albumId",
        "variableName": "albumId"
      },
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
      (v0/*: any*/),
      (v1/*: any*/),
      (v2/*: any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "TagSelectorSearchQuery",
    "selections": (v3/*: any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v2/*: any*/),
      (v0/*: any*/),
      (v1/*: any*/)
    ],
    "kind": "Operation",
    "name": "TagSelectorSearchQuery",
    "selections": (v3/*: any*/)
  },
  "params": {
    "cacheID": "e5e07309b4c5dc3e512822655c30b27d",
    "id": null,
    "metadata": {},
    "name": "TagSelectorSearchQuery",
    "operationKind": "query",
    "text": "query TagSelectorSearchQuery(\n  $keyword: String\n  $albumId: ID\n  $first: Int\n) {\n  tagSearch(keyword: $keyword, albumId: $albumId, first: $first) {\n    id\n    name\n  }\n}\n"
  }
};
})();

(node as any).hash = "02f8a65203598f4f8a65ec593c39dce5";

export default node;
