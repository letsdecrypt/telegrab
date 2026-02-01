/**
 * @generated SignedSource<<b66a393d14c4aee040cbf4f65023f003>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskStatus = "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type EnqueueTaskInput = {
  clientMutationId?: string | null | undefined;
  id: string;
};
export type AppCoverMutation$variables = {
  input: EnqueueTaskInput;
};
export type AppCoverMutation$data = {
  readonly enqueueTask: {
    readonly task: {
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly startedAt: any | null | undefined;
      readonly status: TaskStatus;
      readonly taskType: TaskType;
    };
  };
};
export type AppCoverMutation = {
  response: AppCoverMutation$data;
  variables: AppCoverMutation$variables;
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
    "concreteType": "EnqueueTaskPayload",
    "kind": "LinkedField",
    "name": "enqueueTask",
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
            "name": "startedAt",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "taskType",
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
    "name": "AppCoverMutation",
    "selections": (v1/*: any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*: any*/),
    "kind": "Operation",
    "name": "AppCoverMutation",
    "selections": (v1/*: any*/)
  },
  "params": {
    "cacheID": "49b0e2a13cd421deb4bb84cdc5dc5bce",
    "id": null,
    "metadata": {},
    "name": "AppCoverMutation",
    "operationKind": "mutation",
    "text": "mutation AppCoverMutation(\n  $input: EnqueueTaskInput!\n) {\n  enqueueTask(input: $input) {\n    task {\n      id\n      innerId\n      status\n      startedAt\n      taskType\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "11fa2d5732bc2552202a31385137aeb6";

export default node;
