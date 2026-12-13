/**
 * @generated SignedSource<<d6f475c57abec8583ce6da6aecfdd5a2>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagsManagementUpdateMutation$variables = {
  description?: string | null | undefined;
  id: string;
  name?: string | null | undefined;
};
export type TagsManagementUpdateMutation$data = {
  readonly updateTag: {
    readonly tag: {
      readonly albumCount: number;
      readonly description: string | null | undefined;
      readonly id: string;
      readonly name: string;
    };
  };
};
export type TagsManagementUpdateMutation = {
  response: TagsManagementUpdateMutation$data;
  variables: TagsManagementUpdateMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "description"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "id"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "name"
},
v3 = [
  {
    "alias": null,
    "args": [
      {
        "fields": [
          {
            "kind": "Variable",
            "name": "description",
            "variableName": "description"
          },
          {
            "kind": "Variable",
            "name": "id",
            "variableName": "id"
          },
          {
            "kind": "Variable",
            "name": "name",
            "variableName": "name"
          }
        ],
        "kind": "ObjectValue",
        "name": "input"
      }
    ],
    "concreteType": "UpdateTagPayload",
    "kind": "LinkedField",
    "name": "updateTag",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Tag",
        "kind": "LinkedField",
        "name": "tag",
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
            "name": "name",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "description",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "albumCount",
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
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/),
      (v2/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "TagsManagementUpdateMutation",
    "selections": (v3/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v2/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "TagsManagementUpdateMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "b787c62a4759eebff1877183634238b4",
    "id": null,
    "metadata": {},
    "name": "TagsManagementUpdateMutation",
    "operationKind": "mutation",
    "text": "mutation TagsManagementUpdateMutation(\n  $id: String!\n  $name: String\n  $description: String\n) {\n  updateTag(input: {id: $id, name: $name, description: $description}) {\n    tag {\n      id\n      name\n      description\n      albumCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "dfc723bfcf27f8b7652087c3d79b5c79";

export default node;
