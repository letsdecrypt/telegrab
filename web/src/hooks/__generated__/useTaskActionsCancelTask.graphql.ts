/**
 * @generated SignedSource<<22ccb4c2e2c78d84acda73198909ffcd>>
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
export type useTaskActionsCancelTask$variables = {
  input: CancelTaskInput;
};
export type useTaskActionsCancelTask$data = {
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
export type useTaskActionsCancelTask = {
  response: useTaskActionsCancelTask$data;
  variables: useTaskActionsCancelTask$variables;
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
    "name": "useTaskActionsCancelTask",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "useTaskActionsCancelTask",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "549895e545da74e9a36b49eebcf024a0",
    "id": null,
    "metadata": {},
    "name": "useTaskActionsCancelTask",
    "operationKind": "mutation",
    "text": "mutation useTaskActionsCancelTask(\n  $input: CancelTaskInput!\n) {\n  cancelTask(input: $input) {\n    task {\n      id\n      taskType\n      innerId\n      status\n      createdAt\n      completedAt\n      result\n      error\n      retryCount\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "d9fc319ae174dd1bdc11dd89dfd5595a";

export default node;
