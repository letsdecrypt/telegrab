/**
 * @generated SignedSource<<ed493f4e1aff47dabf14d8d4c746cd05>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type BatchTagSearchQuery$variables = {
  first?: number | null | undefined;
  keyword?: string | null | undefined;
};
export type BatchTagSearchQuery$data = {
  readonly tagSearch: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
  }>;
};
export type BatchTagSearchQuery = {
  response: BatchTagSearchQuery$data;
  variables: BatchTagSearchQuery$variables;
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
    "name": "BatchTagSearchQuery",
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
    "name": "BatchTagSearchQuery",
    "selections": (v2/*:: as any*/)
  },
  "params": {
    "cacheID": "3fc0fbd128318d2ead5e7dbe202afed4",
    "id": null,
    "metadata": {},
    "name": "BatchTagSearchQuery",
    "operationKind": "query",
    "text": "query BatchTagSearchQuery(\n  $keyword: String\n  $first: Int\n) {\n  tagSearch(keyword: $keyword, first: $first) {\n    id\n    name\n  }\n}\n"
  }
};
})();

(node as any).hash = "2fa30ded321601468d175af591bff2b9";

export default node;
