/**
 * @generated SignedSource<<168001718f8383a4767666d9838888d2>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type CleanUpInput = {
  clientMutationId?: string | null | undefined;
  keepRecent: number;
};
export type TaskManagementCleanupMutation$variables = {
  input: CleanUpInput;
};
export type TaskManagementCleanupMutation$data = {
  readonly cleanupCompleted: {
    readonly remainingCompleted: number;
    readonly removedCount: number;
  };
};
export type TaskManagementCleanupMutation = {
  response: TaskManagementCleanupMutation$data;
  variables: TaskManagementCleanupMutation$variables;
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
    "concreteType": "CleanUpPayload",
    "kind": "LinkedField",
    "name": "cleanupCompleted",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "removedCount",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "remainingCompleted",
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
    "name": "TaskManagementCleanupMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "TaskManagementCleanupMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "17b7eff68fea6898b11ec964b885c466",
    "id": null,
    "metadata": {},
    "name": "TaskManagementCleanupMutation",
    "operationKind": "mutation",
    "text": "mutation TaskManagementCleanupMutation(\n  $input: CleanUpInput!\n) {\n  cleanupCompleted(input: $input) {\n    removedCount\n    remainingCompleted\n  }\n}\n"
  }
};
})();

(node as any).hash = "526eaf82c2ce5e1ae423e6e20a67a7f3";

export default node;
