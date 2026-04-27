/**
 * @generated SignedSource<<9bd7b5c44b5033010c2bbb072c797e5a>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagsManagementQuery$variables = Record<PropertyKey, never>;
export type TagsManagementQuery$data = {
  readonly tags: ReadonlyArray<{
    readonly albumCount: number;
    readonly description: string | null | undefined;
    readonly id: string;
    readonly name: string;
  }>;
};
export type TagsManagementQuery = {
  response: TagsManagementQuery$data;
  variables: TagsManagementQuery$variables;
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
        "name": "description",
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
    "name": "TagsManagementQuery",
    "selections": (v0/*: any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "TagsManagementQuery",
    "selections": (v0/*: any*/)
  },
  "params": {
    "cacheID": "dbf7936eac32d3a512026ba5fb58025e",
    "id": null,
    "metadata": {},
    "name": "TagsManagementQuery",
    "operationKind": "query",
    "text": "query TagsManagementQuery {\n  tags {\n    id\n    name\n    description\n    albumCount\n  }\n}\n"
  }
};
})();

(node as any).hash = "8239e05ded80855018b28f9eb772f9e0";

export default node;
