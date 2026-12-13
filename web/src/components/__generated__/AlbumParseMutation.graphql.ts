/**
 * @generated SignedSource<<dc2c746dff722c5b22099600bcd8eb7e>>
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
export type AlbumParseMutation$variables = {
  input: EnqueueTaskInput;
};
export type AlbumParseMutation$data = {
  readonly enqueueTask: {
    readonly task: {
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly taskType: TaskType;
    };
  };
};
export type AlbumParseMutation = {
  response: AlbumParseMutation$data;
  variables: AlbumParseMutation$variables;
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
    "name": "AlbumParseMutation",
    "selections": (v1/*: any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*: any*/),
    "kind": "Operation",
    "name": "AlbumParseMutation",
    "selections": (v1/*: any*/)
  },
  "params": {
    "cacheID": "0ab40721366c058718dea3715f464a02",
    "id": null,
    "metadata": {},
    "name": "AlbumParseMutation",
    "operationKind": "mutation",
    "text": "mutation AlbumParseMutation(\n  $input: EnqueueTaskInput!\n) {\n  enqueueTask(input: $input) {\n    task {\n      id\n      innerId\n      taskType\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "33fa7d2125dfa8708ba282480748ca73";

export default node;
