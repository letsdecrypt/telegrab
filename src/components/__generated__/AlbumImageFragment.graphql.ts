/**
 * @generated SignedSource<<eb93149f20ca11f81d0d762818e95653>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type AlbumImageFragment$data = {
  readonly id: string;
  readonly seq: number;
  readonly status: number;
  readonly url: string;
  readonly " $fragmentType": "AlbumImageFragment";
};
export type AlbumImageFragment$key = {
  readonly " $data"?: AlbumImageFragment$data;
  readonly " $fragmentSpreads": FragmentRefs<"AlbumImageFragment">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "AlbumImageFragment",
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
      "name": "status",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "seq",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "url",
      "storageKey": null
    }
  ],
  "type": "Image",
  "abstractKey": null
};

(node as any).hash = "e053ac9d9ea2cdc72bb711c786602146";

export default node;
