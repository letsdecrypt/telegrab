/**
 * @generated SignedSource<<0e5fcfbac7b645acd84b9c8cc115d4a8>>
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
export type TaskCenterCleanupMutation$variables = {
  input: CleanUpInput;
};
export type TaskCenterCleanupMutation$data = {
  readonly cleanupCompleted: {
    readonly remainingCompleted: number;
    readonly removedCount: number;
  };
};
export type TaskCenterCleanupMutation = {
  response: TaskCenterCleanupMutation$data;
  variables: TaskCenterCleanupMutation$variables;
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
    "name": "TaskCenterCleanupMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "TaskCenterCleanupMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "d98ff2e8431e0f9713cbbab00055d47b",
    "id": null,
    "metadata": {},
    "name": "TaskCenterCleanupMutation",
    "operationKind": "mutation",
    "text": "mutation TaskCenterCleanupMutation(\n  $input: CleanUpInput!\n) {\n  cleanupCompleted(input: $input) {\n    removedCount\n    remainingCompleted\n  }\n}\n"
  }
};
})();

(node as any).hash = "db7985bc537a9098ce7198a84a40bd89";

export default node;
