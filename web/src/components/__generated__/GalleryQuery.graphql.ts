/**
 * @generated SignedSource<<a1a047e333b4ad0e730e814e43eba6a2>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type AlbumSortBy = "ID" | "PAGE_COUNT" | "PAGE_DATE" | "TITLE" | "%future added value";
export type SortOrder = "ASC" | "DESC" | "%future added value";
export type GalleryQuery$variables = {
  dateFrom?: any | null | undefined;
  dateTo?: any | null | undefined;
  maxCount?: number | null | undefined;
  minCount?: number | null | undefined;
  order?: SortOrder | null | undefined;
  sortBy?: AlbumSortBy | null | undefined;
  status?: number | null | undefined;
  tagIds?: ReadonlyArray<string> | null | undefined;
};
export type GalleryQuery$data = {
  readonly " $fragmentSpreads": FragmentRefs<"GalleryAlbumsFragment">;
};
export type GalleryQuery = {
  response: GalleryQuery$data;
  variables: GalleryQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "dateFrom"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "dateTo"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "maxCount"
},
v3 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "minCount"
},
v4 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "order"
},
v5 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "sortBy"
},
v6 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "status"
},
v7 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "tagIds"
},
v8 = {
  "kind": "Variable",
  "name": "dateFrom",
  "variableName": "dateFrom"
},
v9 = {
  "kind": "Variable",
  "name": "dateTo",
  "variableName": "dateTo"
},
v10 = {
  "kind": "Variable",
  "name": "maxCount",
  "variableName": "maxCount"
},
v11 = {
  "kind": "Variable",
  "name": "minCount",
  "variableName": "minCount"
},
v12 = {
  "kind": "Variable",
  "name": "order",
  "variableName": "order"
},
v13 = {
  "kind": "Variable",
  "name": "sortBy",
  "variableName": "sortBy"
},
v14 = {
  "kind": "Variable",
  "name": "status",
  "variableName": "status"
},
v15 = {
  "kind": "Variable",
  "name": "tagIds",
  "variableName": "tagIds"
},
v16 = [
  (v8/*:: as any*/),
  (v9/*:: as any*/),
  {
    "kind": "Literal",
    "name": "first",
    "value": 12
  },
  (v10/*:: as any*/),
  (v11/*:: as any*/),
  (v12/*:: as any*/),
  (v13/*:: as any*/),
  (v14/*:: as any*/),
  (v15/*:: as any*/)
],
v17 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "id",
  "storageKey": null
},
v18 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "url",
  "storageKey": null
},
v19 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "status",
  "storageKey": null
};
return {
  "fragment": {
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/),
      (v2/*:: as any*/),
      (v3/*:: as any*/),
      (v4/*:: as any*/),
      (v5/*:: as any*/),
      (v6/*:: as any*/),
      (v7/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "GalleryQuery",
    "selections": [
      {
        "args": [
          (v8/*:: as any*/),
          (v9/*:: as any*/),
          (v10/*:: as any*/),
          (v11/*:: as any*/),
          (v12/*:: as any*/),
          (v13/*:: as any*/),
          (v14/*:: as any*/),
          (v15/*:: as any*/)
        ],
        "kind": "FragmentSpread",
        "name": "GalleryAlbumsFragment"
      }
    ],
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v4/*:: as any*/),
      (v5/*:: as any*/),
      (v6/*:: as any*/),
      (v7/*:: as any*/),
      (v0/*:: as any*/),
      (v1/*:: as any*/),
      (v3/*:: as any*/),
      (v2/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "GalleryQuery",
    "selections": [
      {
        "alias": null,
        "args": (v16/*:: as any*/),
        "concreteType": "AlbumsConnection",
        "kind": "LinkedField",
        "name": "albums",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": null,
            "concreteType": "PageInfo",
            "kind": "LinkedField",
            "name": "pageInfo",
            "plural": false,
            "selections": [
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "hasPreviousPage",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "hasNextPage",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "startCursor",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "endCursor",
                "storageKey": null
              }
            ],
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "concreteType": "AlbumsEdge",
            "kind": "LinkedField",
            "name": "edges",
            "plural": true,
            "selections": [
              {
                "alias": null,
                "args": null,
                "concreteType": "Album",
                "kind": "LinkedField",
                "name": "node",
                "plural": false,
                "selections": [
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  (v19/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "albumStatus",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "pageDate",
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
                    "name": "title",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "count",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "Tag",
                    "kind": "LinkedField",
                    "name": "tags",
                    "plural": true,
                    "selections": [
                      (v17/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "name",
                        "storageKey": null
                      }
                    ],
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": [
                      {
                        "kind": "Literal",
                        "name": "first",
                        "value": 1
                      }
                    ],
                    "concreteType": "ImagesConnection",
                    "kind": "LinkedField",
                    "name": "images",
                    "plural": false,
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "Image",
                        "kind": "LinkedField",
                        "name": "nodes",
                        "plural": true,
                        "selections": [
                          (v17/*:: as any*/),
                          (v19/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "seq",
                            "storageKey": null
                          },
                          (v18/*:: as any*/)
                        ],
                        "storageKey": null
                      }
                    ],
                    "storageKey": "images(first:1)"
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "__typename",
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "cursor",
                "storageKey": null
              }
            ],
            "storageKey": null
          }
        ],
        "storageKey": null
      },
      {
        "alias": null,
        "args": (v16/*:: as any*/),
        "filters": [
          "order",
          "sortBy",
          "status",
          "tagIds",
          "dateFrom",
          "dateTo",
          "minCount",
          "maxCount"
        ],
        "handle": "connection",
        "key": "GalleryAlbumsFragment_albums",
        "kind": "LinkedHandle",
        "name": "albums"
      }
    ]
  },
  "params": {
    "cacheID": "da8607022ca8a832bb1d592f46b15a6d",
    "id": null,
    "metadata": {},
    "name": "GalleryQuery",
    "operationKind": "query",
    "text": "query GalleryQuery(\n  $order: SortOrder\n  $sortBy: AlbumSortBy\n  $status: Int\n  $tagIds: [ID!]\n  $dateFrom: DateTime\n  $dateTo: DateTime\n  $minCount: Int\n  $maxCount: Int\n) {\n  ...GalleryAlbumsFragment_20SudI\n}\n\nfragment AlbumFragment on Album {\n  id\n  url\n  status\n  albumStatus\n  pageDate\n  pageTitle\n  title\n  count\n  tags {\n    id\n    name\n  }\n  images(first: 1) {\n    nodes {\n      ...AlbumImageFragment\n    }\n  }\n}\n\nfragment AlbumImageFragment on Image {\n  id\n  status\n  seq\n  url\n}\n\nfragment GalleryAlbumsFragment_20SudI on QueryRoot {\n  albums(first: 12, order: $order, sortBy: $sortBy, status: $status, tagIds: $tagIds, dateFrom: $dateFrom, dateTo: $dateTo, minCount: $minCount, maxCount: $maxCount) {\n    pageInfo {\n      hasPreviousPage\n      hasNextPage\n      startCursor\n      endCursor\n    }\n    edges {\n      node {\n        id\n        ...AlbumFragment\n        __typename\n      }\n      cursor\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "33dc68264c052a4e99676708fc7fafa4";

export default node;
