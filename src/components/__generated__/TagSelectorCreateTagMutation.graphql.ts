/**
 * @generated SignedSource<<b6e0960db860ea92d641d1501a9e6c12>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagSelectorCreateTagMutation$variables = {
  name: string;
};
export type TagSelectorCreateTagMutation$data = {
  readonly createTag: {
    readonly tag: {
      readonly albumCount: number;
      readonly id: string;
      readonly name: string;
    };
  };
};
export type TagSelectorCreateTagMutation = {
  response: TagSelectorCreateTagMutation$data;
  variables: TagSelectorCreateTagMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "name"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "fields": [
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
    "argumentDefinitions": (v0/*: any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "TagSelectorCreateTagMutation",
    "selections": (v1/*: any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*: any*/),
    "kind": "Operation",
    "name": "TagSelectorCreateTagMutation",
    "selections": (v1/*: any*/)
  },
  "params": {
    "cacheID": "a307cfa5123d71788f2044d46dede6bf",
    "id": null,
    "metadata": {},
    "name": "TagSelectorCreateTagMutation",
    "operationKind": "mutation",
    "text": "mutation TagSelectorCreateTagMutation(\n  $name: String!\n) {\n  createTag(input: {name: $name}) {\n    tag {\n      id\n      name\n      albumCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "c8ec0d7eaec3ce21473f024a50499de9";

export default node;
