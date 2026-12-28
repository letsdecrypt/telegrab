/**
 * @generated SignedSource<<b45ec9ec7748230038ef1db8be9a4b24>>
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
    "cacheID": "edc6a0b6715a0a818694a46ff079bb59",
    "id": null,
    "metadata": {},
    "name": "DuplicatesRefetchQuery",
    "operationKind": "query",
    "text": "query DuplicatesRefetchQuery {\n  ...DuplicateGroupsFragment\n}\n\nfragment DuplicateGroupsFragment on QueryRoot {\n  duplicateAlbums {\n    key\n    albums {\n      id\n      albumId\n      url\n      title\n      pageTitle\n      pageDate\n      count\n    }\n  }\n}\n"
  }
};

(node as any).hash = "972a7f48da303eeb5e5770891d02fdfc";

export default node;
