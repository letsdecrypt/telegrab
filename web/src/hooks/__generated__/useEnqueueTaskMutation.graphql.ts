/**
 * @generated SignedSource<<244f6530714dd77d5f9113547321cf60>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type EnqueueTaskInput = {
  clientMutationId?: string | null | undefined;
  id: string;
};
export type useEnqueueTaskMutation$variables = {
  input: EnqueueTaskInput;
};
export type useEnqueueTaskMutation$data = {
  readonly enqueueTask: {
    readonly task: {
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly taskType: TaskType;
    };
  };
};
export type useEnqueueTaskMutation = {
  response: useEnqueueTaskMutation$data;
  variables: useEnqueueTaskMutation$variables;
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
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "useEnqueueTaskMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "useEnqueueTaskMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "9a6324c8267cf2133f87b1160c39aaed",
    "id": null,
    "metadata": {},
    "name": "useEnqueueTaskMutation",
    "operationKind": "mutation",
    "text": "mutation useEnqueueTaskMutation(\n  $input: EnqueueTaskInput!\n) {\n  enqueueTask(input: $input) {\n    task {\n      id\n      innerId\n      taskType\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "389a7d38aba0f379cfd6b63b883b5c3f";

export default node;
