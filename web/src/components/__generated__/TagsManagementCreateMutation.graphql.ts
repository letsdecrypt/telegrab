/**
 * @generated SignedSource<<4d78ef1ed8e1b623a75ff31298856664>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagsManagementCreateMutation$variables = {
  description?: string | null | undefined;
  name: string;
};
export type TagsManagementCreateMutation$data = {
  readonly createTag: {
    readonly tag: {
      readonly albumCount: number;
      readonly description: string | null | undefined;
      readonly id: string;
      readonly name: string;
    };
  };
};
export type TagsManagementCreateMutation = {
  response: TagsManagementCreateMutation$data;
  variables: TagsManagementCreateMutation$variables;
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
  "name": "name"
},
v2 = [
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
            "name": "name",
            "variableName": "name"
          }
        ],
        "kind": "ObjectValue",
        "name": "input"
      }
    ],
    "concreteType": "CreateTagPayload",
    "kind": "LinkedField",
    "name": "createTag",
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
      (v1/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "TagsManagementCreateMutation",
    "selections": (v2/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "TagsManagementCreateMutation",
    "selections": (v2/*:: as any*/)
  },
  "params": {
    "cacheID": "776f6dd9388481b9d0caf04a758e9e0f",
    "id": null,
    "metadata": {},
    "name": "TagsManagementCreateMutation",
    "operationKind": "mutation",
    "text": "mutation TagsManagementCreateMutation(\n  $name: String!\n  $description: String\n) {\n  createTag(input: {name: $name, description: $description}) {\n    tag {\n      id\n      name\n      description\n      albumCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "87165e09976e1d3a5d68f971cc6e0da9";

export default node;
