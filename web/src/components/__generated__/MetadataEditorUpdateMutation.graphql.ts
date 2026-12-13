/**
 * @generated SignedSource<<f2c9b8dbda88be05ec70f4f9dc6e7423>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type UpdateAlbumInput = {
  ageRating?: string | null | undefined;
  blackAndWhite?: boolean | null | undefined;
  characters?: string | null | undefined;
  clientMutationId?: string | null | undefined;
  colorist?: string | null | undefined;
  communityRating?: string | null | undefined;
  count?: string | null | undefined;
  coverArtist?: string | null | undefined;
  criticalRating?: string | null | undefined;
  day?: number | null | undefined;
  editor?: string | null | undefined;
  format?: string | null | undefined;
  genre?: string | null | undefined;
  id: string;
  imprint?: string | null | undefined;
  inker?: string | null | undefined;
  language?: string | null | undefined;
  letterer?: string | null | undefined;
  locations?: string | null | undefined;
  month?: number | null | undefined;
  notes?: string | null | undefined;
  number?: string | null | undefined;
  pageCount?: string | null | undefined;
  pageDate?: any | null | undefined;
  pageTitle?: string | null | undefined;
  penciller?: string | null | undefined;
  publisher?: string | null | undefined;
  scanInformation?: string | null | undefined;
  series?: string | null | undefined;
  seriesGroup?: string | null | undefined;
  storyArc?: string | null | undefined;
  summary?: string | null | undefined;
  tags?: string | null | undefined;
  teams?: string | null | undefined;
  title?: string | null | undefined;
  volume?: string | null | undefined;
  web?: string | null | undefined;
  writer?: string | null | undefined;
  year?: number | null | undefined;
};
export type MetadataEditorUpdateMutation$variables = {
  input: UpdateAlbumInput;
};
export type MetadataEditorUpdateMutation$data = {
  readonly updateAlbum: {
    readonly album: {
      readonly id: string;
      readonly title: string | null | undefined;
    };
  };
};
export type MetadataEditorUpdateMutation = {
  response: MetadataEditorUpdateMutation$data;
  variables: MetadataEditorUpdateMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "input"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "input",
        "variableName": "input"
      }
    ],
    "concreteType": "UpdateAlbumPayload",
    "kind": "LinkedField",
    "name": "updateAlbum",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Album",
        "kind": "LinkedField",
        "name": "album",
        "plural": false,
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
            "name": "title",
            "storageKey": null
          }
        ],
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
    "name": "MetadataEditorUpdateMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "MetadataEditorUpdateMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "25dfcc3f2e5aac52d31126bb7f5d29ec",
    "id": null,
    "metadata": {},
    "name": "MetadataEditorUpdateMutation",
    "operationKind": "mutation",
    "text": "mutation MetadataEditorUpdateMutation(\n  $input: UpdateAlbumInput!\n) {\n  updateAlbum(input: $input) {\n    album {\n      id\n      title\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "27baeb7a947076b6c2584768a996764e";

export default node;
