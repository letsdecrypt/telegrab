/**
 * @generated SignedSource<<87c81b06e0213e74be5633e0ba530f93>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskStatus = "CANCELLED" | "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type CancelTaskInput = {
  clientMutationId?: string | null | undefined;
  taskId: string;
};
export type CancelTaskMutation$variables = {
  input: CancelTaskInput;
};
export type CancelTaskMutation$data = {
  readonly cancelTask: {
    readonly task: {
      readonly completedAt: any | null | undefined;
      readonly createdAt: any;
      readonly error: string | null | undefined;
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly result: string | null | undefined;
      readonly retryCount: number;
      readonly status: TaskStatus;
      readonly taskType: TaskType;
    };
  };
};
export type CancelTaskMutation = {
  response: CancelTaskMutation$data;
  variables: CancelTaskMutation$variables;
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
    "concreteType": "CancelTaskPayload",
    "kind": "LinkedField",
    "name": "cancelTask",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Task",
        "kind": "LinkedField",
        "name": "task",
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
            "name": "taskType",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "innerId",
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
            "name": "createdAt",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "completedAt",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "result",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "error",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "retryCount",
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
    "name": "CancelTaskMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "CancelTaskMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "d164e68e8507e71f1951750cb5f0dfe0",
    "id": null,
    "metadata": {},
    "name": "CancelTaskMutation",
    "operationKind": "mutation",
    "text": "mutation CancelTaskMutation(\n  $input: CancelTaskInput!\n) {\n  cancelTask(input: $input) {\n    task {\n      id\n      taskType\n      innerId\n      status\n      createdAt\n      completedAt\n      result\n      error\n      retryCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "aa369792bee9107e405cab5dfecbc3a4";

export default node;
