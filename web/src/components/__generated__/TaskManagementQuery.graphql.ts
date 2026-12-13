/**
 * @generated SignedSource<<713f3b159fd810cbfa37e4e571f19d3c>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskStatus = "CANCELLED" | "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type TaskManagementQuery$variables = Record<PropertyKey, never>;
export type TaskManagementQuery$data = {
  readonly activeTasks: ReadonlyArray<{
    readonly description: string;
    readonly durationSecs: number;
    readonly progress: number | null | undefined;
    readonly startedAt: any;
    readonly taskId: string;
    readonly taskType: TaskType;
    readonly workerId: number;
  }>;
  readonly tasks: ReadonlyArray<{
    readonly completedAt: any | null | undefined;
    readonly createdAt: any;
    readonly error: string | null | undefined;
    readonly id: string;
    readonly innerId: string | null | undefined;
    readonly result: string | null | undefined;
    readonly retryCount: number;
    readonly status: TaskStatus;
    readonly taskType: TaskType;
  }>;
};
export type TaskManagementQuery = {
  response: TaskManagementQuery$data;
  variables: TaskManagementQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "taskType",
  "storageKey": null
},
v1 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "Task",
    "kind": "LinkedField",
    "name": "tasks",
    "plural": true,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "id",
        "storageKey": null
      },
      (v0/*:: as any*/),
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
  },
  {
    "alias": null,
    "args": null,
    "concreteType": "ActiveTask",
    "kind": "LinkedField",
    "name": "activeTasks",
    "plural": true,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "taskId",
        "storageKey": null
      },
      (v0/*:: as any*/),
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
        "name": "workerId",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "startedAt",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "durationSecs",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "progress",
        "storageKey": null
      }
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "TaskManagementQuery",
    "selections": (v1/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "TaskManagementQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "6fe50114dbfd8af5e92d9ba090e80eec",
    "id": null,
    "metadata": {},
    "name": "TaskManagementQuery",
    "operationKind": "query",
    "text": "query TaskManagementQuery {\n  tasks {\n    id\n    taskType\n    innerId\n    status\n    createdAt\n    completedAt\n    result\n    error\n    retryCount\n  }\n  activeTasks {\n    taskId\n    taskType\n    description\n    workerId\n    startedAt\n    durationSecs\n    progress\n  }\n}\n"
  }
};
})();

(node as any).hash = "8cadf1062a87077c26601592ef4d661a";

export default node;
