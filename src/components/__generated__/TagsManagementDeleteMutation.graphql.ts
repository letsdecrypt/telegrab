/**
 * @generated SignedSource<<b79e45867ac730ab8912dbe10fa86dae>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TagsManagementDeleteMutation$variables = {
  id: string;
};
export type TagsManagementDeleteMutation$data = {
  readonly deleteTag: {
    readonly deletedId: string;
  };
};
export type TagsManagementDeleteMutation = {
  response: TagsManagementDeleteMutation$data;
  variables: TagsManagementDeleteMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "id"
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
            "name": "id",
            "variableName": "id"
          }
        ],
        "kind": "ObjectValue",
        "name": "input"
      }
    ],
    "concreteType": "DeleteTagPayload",
    "kind": "LinkedField",
    "name": "deleteTag",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "deletedId",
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
    "name": "TagsManagementDeleteMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "TagsManagementDeleteMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "0e4e627e6a245b258494a4a7604d6983",
    "id": null,
    "metadata": {},
    "name": "TagsManagementDeleteMutation",
    "operationKind": "mutation",
    "text": "mutation TagsManagementDeleteMutation(\n  $id: String!\n) {\n  deleteTag(input: {id: $id}) {\n    deletedId\n  }\n}\n"
  }
};
})();

(node as any).hash = "0ecbc59511affe520bf47bca2ebd88ee";

export default node;
