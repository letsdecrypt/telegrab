/**
 * @generated SignedSource<<e8ee940cd53f4bddc9e1a00c53dcc0f1>>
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
export type TasksPageCleanupMutation$variables = {
  input: CleanUpInput;
};
export type TasksPageCleanupMutation$data = {
  readonly cleanupCompleted: {
    readonly remainingCompleted: number;
    readonly removedCount: number;
  };
};
export type TasksPageCleanupMutation = {
  response: TasksPageCleanupMutation$data;
  variables: TasksPageCleanupMutation$variables;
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
    "name": "TasksPageCleanupMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "TasksPageCleanupMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "35d88160f8aa8b2dd9c3befbacaa16d1",
    "id": null,
    "metadata": {},
    "name": "TasksPageCleanupMutation",
    "operationKind": "mutation",
    "text": "mutation TasksPageCleanupMutation(\n  $input: CleanUpInput!\n) {\n  cleanupCompleted(input: $input) {\n    removedCount\n    remainingCompleted\n  }\n}\n"
  }
};
})();

(node as any).hash = "079031dd13a28d5d55a8503d3335ef0a";

export default node;
