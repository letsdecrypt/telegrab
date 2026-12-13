/**
 * @generated SignedSource<<9958fd1737c8e29106e53ac3538f3c03>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type DuplicatesRefetchQuery$variables = Record<PropertyKey, never>;
export type DuplicatesRefetchQuery$data = {
  readonly " $fragmentSpreads": FragmentRefs<"DuplicateGroupsFragment">;
};
export type DuplicatesRefetchQuery = {
  response: DuplicatesRefetchQuery$data;
  variables: DuplicatesRefetchQuery$variables;
};

const node: ConcreteRequest = {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "DuplicatesRefetchQuery",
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
    "name": "DuplicatesRefetchQuery",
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
    "cacheID": "5e599c320b0bff8a06932362ab3a9f40",
    "id": null,
    "metadata": {},
    "name": "DuplicatesRefetchQuery",
    "operationKind": "query",
    "text": "query DuplicatesRefetchQuery {\n  ...DuplicateGroupsFragment\n}\n\nfragment DuplicateGroupsFragment on QueryRoot {\n  duplicateAlbums {\n    key\n    albums {\n      id\n      docId\n      url\n      title\n      pageTitle\n      pageDate\n      count\n    }\n  }\n}\n"
  }
};

(node as any).hash = "3e71e45885d61fc6c059bfb3550de3df";

export default node;
