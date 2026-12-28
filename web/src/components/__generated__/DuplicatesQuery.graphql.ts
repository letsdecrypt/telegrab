/**
 * @generated SignedSource<<4ab68e7a9291bce4cda5ca941487ed73>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type DuplicatesQuery$variables = Record<PropertyKey, never>;
export type DuplicatesQuery$data = {
  readonly " $fragmentSpreads": FragmentRefs<"DuplicateGroupsFragment">;
};
export type DuplicatesQuery = {
  response: DuplicatesQuery$data;
  variables: DuplicatesQuery$variables;
};

const node: ConcreteRequest = {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "DuplicatesQuery",
    "selections": [
      {
        "args": null,
        "kind": "FragmentSpread",
        "name": "DuplicateGroupsFragment"
      }
    ],
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "DuplicatesQuery",
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "DuplicateGroup",
        "kind": "LinkedField",
        "name": "duplicateAlbums",
        "plural": true,
        "selections": [
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "key",
            "storageKey": null
          },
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
                "name": "url",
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
                "name": "count",
                "storageKey": null
              }
            ],
            "storageKey": null
          }
        ],
        "storageKey": null
      }
    ]
  },
  "params": {
    "cacheID": "5bede74c4b86ff01797f66c1070b8c92",
    "id": null,
    "metadata": {},
    "name": "DuplicatesQuery",
    "operationKind": "query",
    "text": "query DuplicatesQuery {\n  ...DuplicateGroupsFragment\n}\n\nfragment DuplicateGroupsFragment on QueryRoot {\n  duplicateAlbums {\n    key\n    albums {\n      id\n      albumId\n      url\n      title\n      pageTitle\n      count\n    }\n  }\n}\n"
  }
};

(node as any).hash = "584c9479d6eacca3f42c619b7f74b87e";

export default node;
