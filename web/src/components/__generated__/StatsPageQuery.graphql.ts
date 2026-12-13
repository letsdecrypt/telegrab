/**
 * @generated SignedSource<<19d225eaa34445df1c916732f8e343a5>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type StatsPageQuery$variables = Record<PropertyKey, never>;
export type StatsPageQuery$data = {
  readonly stats: {
    readonly albumCount: number;
    readonly cbzBytes: number;
    readonly cbzCount: number;
    readonly failedTaskCount: number;
    readonly imageCount: number;
    readonly picBytes: number;
    readonly storageBytes: number;
    readonly tagCount: number;
  };
  readonly tags: ReadonlyArray<{
    readonly albumCount: number;
    readonly name: string;
  }>;
};
export type StatsPageQuery = {
  response: StatsPageQuery$data;
  variables: StatsPageQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "albumCount",
  "storageKey": null
},
v1 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "Stats",
    "kind": "LinkedField",
    "name": "stats",
    "plural": false,
    "selections": [
      (v0/*:: as any*/),
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "imageCount",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tagCount",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "cbzCount",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "failedTaskCount",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "picBytes",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "cbzBytes",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "storageBytes",
        "storageKey": null
      }
    ],
    "storageKey": null
  },
  {
    "alias": null,
    "args": null,
    "concreteType": "Tag",
    "kind": "LinkedField",
    "name": "tags",
    "plural": true,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "name",
        "storageKey": null
      },
      (v0/*:: as any*/)
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "StatsPageQuery",
    "selections": (v1/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "StatsPageQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "9591481f6bafe9d06d2c0ff4eabba0ad",
    "id": null,
    "metadata": {},
    "name": "StatsPageQuery",
    "operationKind": "query",
    "text": "query StatsPageQuery {\n  stats {\n    albumCount\n    imageCount\n    tagCount\n    cbzCount\n    failedTaskCount\n    picBytes\n    cbzBytes\n    storageBytes\n  }\n  tags {\n    name\n    albumCount\n  }\n}\n"
  }
};
})();

(node as any).hash = "85165adba9bc915593d4768245c4c54d";

export default node;
