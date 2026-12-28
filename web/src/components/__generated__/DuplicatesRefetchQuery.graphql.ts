/**
 * @generated SignedSource<<58ed17ef574a16486ea2d884e5a511fa>>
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
    "cacheID": "d777903b3cd30d7847a58a00ae33729c",
    "id": null,
    "metadata": {},
    "name": "DuplicatesRefetchQuery",
    "operationKind": "query",
    "text": "query DuplicatesRefetchQuery {\n  ...DuplicateGroupsFragment\n}\n\nfragment DuplicateGroupsFragment on QueryRoot {\n  duplicateAlbums {\n    key\n    albums {\n      id\n      albumId\n      url\n      title\n      pageTitle\n      count\n    }\n  }\n}\n"
  }
};

(node as any).hash = "117fd31d18a791b1dea3882c70e41366";

export default node;
