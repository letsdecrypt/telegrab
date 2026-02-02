/**
 * @generated SignedSource<<681bd4dc51220d6e8590c92ac4a15be8>>
 * @lightSyntaxTransform
 * @nogrep
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskEventType = "QUEUE_CLEARED" | "TASK_ADDED" | "TASK_PROGRESS" | "TASK_REMOVED" | "TASK_UPDATED" | "%future added value";
export type TaskStatus = "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type useTaskSubscriptionTaskUpdatedSubscription$variables = Record<PropertyKey, never>;
export type useTaskSubscriptionTaskUpdatedSubscription$data = {
  readonly events: {
    readonly task?: {
      readonly createdAt: any;
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly status: TaskStatus;
      readonly taskType: TaskType;
    };
    readonly taskId?: string;
    readonly type: TaskEventType;
  };
};
export type useTaskSubscriptionTaskUpdatedSubscription = {
  response: useTaskSubscriptionTaskUpdatedSubscription$data;
  variables: useTaskSubscriptionTaskUpdatedSubscription$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "type",
  "storageKey": null
},
v1 = [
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
        "name": "taskType",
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
        "name": "createdAt",
        "storageKey": null
      }
    ],
    "storageKey": null
  }
],
v2 = {
  "kind": "InlineFragment",
  "selections": (v1/*: any*/),
  "type": "TaskAdded",
  "abstractKey": null
},
v3 = {
  "kind": "InlineFragment",
  "selections": (v1/*: any*/),
  "type": "TaskUpdated",
  "abstractKey": null
},
v4 = {
  "kind": "InlineFragment",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "taskId",
      "storageKey": null
    }
  ],
  "type": "TaskRemoved",
  "abstractKey": null
};
return {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "useTaskSubscriptionTaskUpdatedSubscription",
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": null,
        "kind": "LinkedField",
        "name": "events",
        "plural": false,
        "selections": [
          (v0/*: any*/),
          (v2/*: any*/),
          (v3/*: any*/),
          (v4/*: any*/)
        ],
        "storageKey": null
      }
    ],
    "type": "SubscriptionRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "useTaskSubscriptionTaskUpdatedSubscription",
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": null,
        "kind": "LinkedField",
        "name": "events",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "__typename",
            "storageKey": null
          },
          (v0/*: any*/),
          (v2/*: any*/),
          (v3/*: any*/),
          (v4/*: any*/)
        ],
        "storageKey": null
      }
    ]
  },
  "params": {
    "cacheID": "081c20d2f55037eb688f97d686537f05",
    "id": null,
    "metadata": {},
    "name": "useTaskSubscriptionTaskUpdatedSubscription",
    "operationKind": "subscription",
    "text": "subscription useTaskSubscriptionTaskUpdatedSubscription {\n  events {\n    __typename\n    type\n    ... on TaskAdded {\n      task {\n        taskType\n        status\n        id\n        innerId\n        createdAt\n      }\n    }\n    ... on TaskUpdated {\n      task {\n        taskType\n        status\n        id\n        innerId\n        createdAt\n      }\n    }\n    ... on TaskRemoved {\n      taskId\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "423127e587bf8e9f7b58bd4214deffde";

export default node;
