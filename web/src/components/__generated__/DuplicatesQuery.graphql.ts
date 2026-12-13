/**
 * @generated SignedSource<<c93755c1b38dbfe32286fd9a6e6575c8>>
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
                "name": "docId",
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
                "name": "pageDate",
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
    "cacheID": "2a1811eb469a6d5c73ca4bc5f885e8ec",
    "id": null,
    "metadata": {},
    "name": "DuplicatesQuery",
    "operationKind": "query",
    "text": "query DuplicatesQuery {\n  ...DuplicateGroupsFragment\n}\n\nfragment DuplicateGroupsFragment on QueryRoot {\n  duplicateAlbums {\n    key\n    albums {\n      id\n      docId\n      url\n      title\n      pageTitle\n      pageDate\n      count\n    }\n  }\n}\n"
  }
};

(node as any).hash = "584c9479d6eacca3f42c619b7f74b87e";

export default node;
