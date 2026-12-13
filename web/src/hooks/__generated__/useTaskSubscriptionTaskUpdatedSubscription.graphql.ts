/**
 * @generated SignedSource<<b23a860c59ac139737cc44ea7b59bce4>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type TaskEventType = "QUEUE_CLEARED" | "TASK_ADDED" | "TASK_PROGRESS" | "TASK_REMOVED" | "TASK_UPDATED" | "%future added value";
export type TaskStatus = "CANCELLED" | "COMPLETED" | "FAILED" | "PENDING" | "PROCESSING" | "%future added value";
export type TaskType = "ALBUM_DOWNLOAD" | "ALBUM_PARSE" | "CBZ_ARCHIVE" | "FS_CBZ_ADDED" | "FS_CBZ_REMOVED" | "HTML_PARSE_ALL" | "IMAGE_DOWNLOAD" | "REMOVE_CBZ" | "SCAN_DIR" | "%future added value";
export type useTaskSubscriptionTaskUpdatedSubscription$variables = Record<PropertyKey, never>;
export type useTaskSubscriptionTaskUpdatedSubscription$data = {
  readonly events: {
    readonly task?: {
      readonly completedAt?: any | null | undefined;
      readonly createdAt: any;
      readonly error?: string | null | undefined;
      readonly id: string;
      readonly innerId: string | null | undefined;
      readonly result?: string | null | undefined;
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
v1 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "taskType",
  "storageKey": null
},
v2 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "status",
  "storageKey": null
},
v3 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "id",
  "storageKey": null
},
v4 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "innerId",
  "storageKey": null
},
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "createdAt",
  "storageKey": null
},
v6 = {
  "kind": "InlineFragment",
  "selections": [
    {
      "alias": null,
      "args": null,
      "concreteType": "Task",
      "kind": "LinkedField",
      "name": "task",
      "plural": false,
      "selections": [
        (v1/*:: as any*/),
        (v2/*:: as any*/),
        (v3/*:: as any*/),
        (v4/*:: as any*/),
        (v5/*:: as any*/)
      ],
      "storageKey": null
    }
  ],
  "type": "TaskAdded",
  "abstractKey": null
},
v7 = {
  "kind": "InlineFragment",
  "selections": [
    {
      "alias": null,
      "args": null,
      "concreteType": "Task",
      "kind": "LinkedField",
      "name": "task",
      "plural": false,
      "selections": [
        (v1/*:: as any*/),
        (v2/*:: as any*/),
        (v3/*:: as any*/),
        (v4/*:: as any*/),
        (v5/*:: as any*/),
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
        }
      ],
      "storageKey": null
    }
  ],
  "type": "TaskUpdated",
  "abstractKey": null
},
v8 = {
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
          (v0/*:: as any*/),
          (v6/*:: as any*/),
          (v7/*:: as any*/),
          (v8/*:: as any*/)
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
          (v0/*:: as any*/),
          (v6/*:: as any*/),
          (v7/*:: as any*/),
          (v8/*:: as any*/)
        ],
        "storageKey": null
      }
    ]
  },
  "params": {
    "cacheID": "5d850ef7170f9330bf9c007b32066c54",
    "id": null,
    "metadata": {},
    "name": "useTaskSubscriptionTaskUpdatedSubscription",
    "operationKind": "subscription",
    "text": "subscription useTaskSubscriptionTaskUpdatedSubscription {\n  events {\n    __typename\n    type\n    ... on TaskAdded {\n      task {\n        taskType\n        status\n        id\n        innerId\n        createdAt\n      }\n    }\n    ... on TaskUpdated {\n      task {\n        taskType\n        status\n        id\n        innerId\n        createdAt\n        completedAt\n        result\n        error\n      }\n    }\n    ... on TaskRemoved {\n      taskId\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "894ff998b94006144d77b96d777018d2";

export default node;
