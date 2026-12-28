/**
 * @generated SignedSource<<97ff003b233a10aa7afbf2616edb28e2>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type DuplicateGroupsFragment$data = {
  readonly duplicateAlbums: ReadonlyArray<{
    readonly albums: ReadonlyArray<{
      readonly albumId: number;
      readonly count: number;
      readonly id: string;
      readonly pageTitle: string | null | undefined;
      readonly title: string | null | undefined;
      readonly url: string;
    }>;
    readonly key: string;
  }>;
  readonly " $fragmentType": "DuplicateGroupsFragment";
};
export type DuplicateGroupsFragment$key = {
  readonly " $data"?: DuplicateGroupsFragment$data;
  readonly " $fragmentSpreads": FragmentRefs<"DuplicateGroupsFragment">;
};

import DuplicatesRefetchQuery_graphql from './DuplicatesRefetchQuery.graphql';

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": {
    "refetch": {
      "connection": null,
      "fragmentPathInResult": [],
      "operation": DuplicatesRefetchQuery_graphql
    }
  },
  "name": "DuplicateGroupsFragment",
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
  ],
  "type": "QueryRoot",
  "abstractKey": null
};

(node as any).hash = "117fd31d18a791b1dea3882c70e41366";

export default node;
