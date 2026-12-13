/**
 * @generated SignedSource<<814f565d6d1c4d7461ac4a342b9e0c1e>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type RepairAlbumInput = {
  albumId: string;
  clientMutationId?: string | null | undefined;
};
export type HealthRepairMutation$variables = {
  input: RepairAlbumInput;
};
export type HealthRepairMutation$data = {
  readonly repairAlbumIntegrity: {
    readonly enqueuedTasks: number;
    readonly resetPics: number;
  };
};
export type HealthRepairMutation = {
  response: HealthRepairMutation$data;
  variables: HealthRepairMutation$variables;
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
    "concreteType": "RepairAlbumPayload",
    "kind": "LinkedField",
    "name": "repairAlbumIntegrity",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "enqueuedTasks",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "resetPics",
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
    "name": "HealthRepairMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "HealthRepairMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "48721d5794799e262289f16963c9bf16",
    "id": null,
    "metadata": {},
    "name": "HealthRepairMutation",
    "operationKind": "mutation",
    "text": "mutation HealthRepairMutation(\n  $input: RepairAlbumInput!\n) {\n  repairAlbumIntegrity(input: $input) {\n    enqueuedTasks\n    resetPics\n  }\n}\n"
  }
};
})();

(node as any).hash = "63be9c0f945c975d6e20b95b1054c00a";

export default node;
