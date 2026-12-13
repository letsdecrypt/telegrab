/**
 * @generated SignedSource<<742e3d152543b8e0c55bb04d06471a0d>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskStatus = "CANCELLED" | "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type RetryTaskInput = {
  clientMutationId?: string | null | undefined;
  taskId: string;
};
export type RetryTaskMutation$variables = {
  input: RetryTaskInput;
};
export type RetryTaskMutation$data = {
  readonly retryTask: {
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
export type RetryTaskMutation = {
  response: RetryTaskMutation$data;
  variables: RetryTaskMutation$variables;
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
    "concreteType": "RetryTaskPayload",
    "kind": "LinkedField",
    "name": "retryTask",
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
    "name": "RetryTaskMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "RetryTaskMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "a81d3abf9d8ff7f0e7a0b3ff621b0ab1",
    "id": null,
    "metadata": {},
    "name": "RetryTaskMutation",
    "operationKind": "mutation",
    "text": "mutation RetryTaskMutation(\n  $input: RetryTaskInput!\n) {\n  retryTask(input: $input) {\n    task {\n      id\n      taskType\n      innerId\n      status\n      createdAt\n      completedAt\n      result\n      error\n      retryCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "993fd4a246a01ae7c354025d783793ec";

export default node;
