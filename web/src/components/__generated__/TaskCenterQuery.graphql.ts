/**
 * @generated SignedSource<<253d63a512e6e767f12f2860e807017d>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskStatus = "CANCELLED" | "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type TaskCenterQuery$variables = Record<PropertyKey, never>;
export type TaskCenterQuery$data = {
  readonly activeTasks: ReadonlyArray<{
    readonly progress: number | null | undefined;
    readonly taskId: string;
    readonly taskType: TaskType;
  }>;
  readonly tasks: ReadonlyArray<{
    readonly createdAt: any;
    readonly error: string | null | undefined;
    readonly id: string;
    readonly result: string | null | undefined;
    readonly retryCount: number;
    readonly status: TaskStatus;
    readonly taskType: TaskType;
  }>;
};
export type TaskCenterQuery = {
  response: TaskCenterQuery$data;
  variables: TaskCenterQuery$variables;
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
    "name": "TaskCenterQuery",
    "selections": (v1/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "TaskCenterQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "1e41a3f74bf4981e2faa2e2561f3f39f",
    "id": null,
    "metadata": {},
    "name": "TaskCenterQuery",
    "operationKind": "query",
    "text": "query TaskCenterQuery {\n  tasks {\n    id\n    taskType\n    status\n    createdAt\n    result\n    error\n    retryCount\n  }\n  activeTasks {\n    taskId\n    taskType\n    progress\n  }\n}\n"
  }
};
})();

(node as any).hash = "0aace225b923ff272b527b0137e2338e";

export default node;
