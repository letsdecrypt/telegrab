/**
 * @generated SignedSource<<02506a2e1edf9555c807933d1d447c32>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type CreateAlbumInput = {
  clientMutationId?: string | null | undefined;
  url: string;
};
export type AddAlbumButtonMutation$variables = {
  input: CreateAlbumInput;
};
export type AddAlbumButtonMutation$data = {
  readonly addAlbum: {
    readonly album: {
      readonly id: string;
      readonly status: number;
      readonly title: string | null | undefined;
      readonly url: string;
    };
  };
};
export type AddAlbumButtonMutation = {
  response: AddAlbumButtonMutation$data;
  variables: AddAlbumButtonMutation$variables;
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
    "concreteType": "CreateAlbumPayload",
    "kind": "LinkedField",
    "name": "addAlbum",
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
            "name": "status",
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
    "name": "AddAlbumButtonMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "AddAlbumButtonMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "d056c12711546913d8ddb75470d5ce5e",
    "id": null,
    "metadata": {},
    "name": "AddAlbumButtonMutation",
    "operationKind": "mutation",
    "text": "mutation AddAlbumButtonMutation(\n  $input: CreateAlbumInput!\n) {\n  addAlbum(input: $input) {\n    album {\n      id\n      url\n      title\n      status\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "9280e74a8353063182c65fdf7fbed784";

export default node;
