/**
 * @generated SignedSource<<be1e6816dfa2317ba5eee06638e1eeee>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type AdminAlbumsQuery$variables = {
  page: number;
  pageSize: number;
  status?: number | null | undefined;
};
export type AdminAlbumsQuery$data = {
  readonly albumList: {
    readonly albums: ReadonlyArray<{
      readonly albumId: number;
      readonly count: number;
      readonly id: string;
      readonly pageTitle: string | null | undefined;
      readonly status: number;
      readonly title: string | null | undefined;
      readonly url: string;
    }>;
    readonly page: number;
    readonly pageSize: number;
    readonly total: number;
    readonly totalPages: number;
  };
};
export type AdminAlbumsQuery = {
  response: AdminAlbumsQuery$data;
  variables: AdminAlbumsQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "page"
  },
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "pageSize"
  },
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "status"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "page",
        "variableName": "page"
      },
      {
        "kind": "Variable",
        "name": "pageSize",
        "variableName": "pageSize"
      },
      {
        "kind": "Variable",
        "name": "status",
        "variableName": "status"
      }
    ],
    "concreteType": "AlbumSearchResult",
    "kind": "LinkedField",
    "name": "albumList",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Album",
        "kind": "LinkedField",
        "name": "albums",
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
            "name": "albumId",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "title",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "pageTitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "status",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "url",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "count",
            "storageKey": null
          }
        ],
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "total",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "page",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "pageSize",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "totalPages",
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
    "name": "AdminAlbumsQuery",
    "selections": (v1/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "AdminAlbumsQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "b379d7be4f57ed6e93d214ff11875146",
    "id": null,
    "metadata": {},
    "name": "AdminAlbumsQuery",
    "operationKind": "query",
    "text": "query AdminAlbumsQuery(\n  $page: Int!\n  $pageSize: Int!\n  $status: Int\n) {\n  albumList(page: $page, pageSize: $pageSize, status: $status) {\n    albums {\n      id\n      albumId\n      title\n      pageTitle\n      status\n      url\n      count\n    }\n    total\n    page\n    pageSize\n    totalPages\n  }\n}\n"
  }
};
})();

(node as any).hash = "5128d42c44d6dd1066c03f182e0e9ec7";

export default node;
