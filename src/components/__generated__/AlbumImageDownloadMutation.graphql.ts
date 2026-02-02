/**
 * @generated SignedSource<<27a647bebd81acde91cf4233c40b1127>>
 * @lightSyntaxTransform
 * @nogrep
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
export type AlbumImageDownloadMutation$variables = {
  input: EnqueueTaskInput;
};
export type AlbumImageDownloadMutation$data = {
  readonly enqueueTask: {
    readonly task: {
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly taskType: TaskType;
    };
  };
};
export type AlbumImageDownloadMutation = {
  response: AlbumImageDownloadMutation$data;
  variables: AlbumImageDownloadMutation$variables;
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
    "argumentDefinitions": (v0/*: any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "AlbumImageDownloadMutation",
    "selections": (v1/*: any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*: any*/),
    "kind": "Operation",
    "name": "AlbumImageDownloadMutation",
    "selections": (v1/*: any*/)
  },
  "params": {
    "cacheID": "a683fed0940e0d8a0e7b3b6748174736",
    "id": null,
    "metadata": {},
    "name": "AlbumImageDownloadMutation",
    "operationKind": "mutation",
    "text": "mutation AlbumImageDownloadMutation(\n  $input: EnqueueTaskInput!\n) {\n  enqueueTask(input: $input) {\n    task {\n      id\n      innerId\n      taskType\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "d41ee1034ee59d41b6267c6aad6cf013";

export default node;
