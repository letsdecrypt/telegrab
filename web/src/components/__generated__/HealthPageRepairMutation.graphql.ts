/**
 * @generated SignedSource<<8dd06260b5fb3961b042fd9f2c257113>>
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
export type HealthPageRepairMutation$variables = {
  input: RepairAlbumInput;
};
export type HealthPageRepairMutation$data = {
  readonly repairAlbumIntegrity: {
    readonly enqueuedTasks: number;
    readonly resetPics: number;
  };
};
export type HealthPageRepairMutation = {
  response: HealthPageRepairMutation$data;
  variables: HealthPageRepairMutation$variables;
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
    "name": "HealthPageRepairMutation",
    "selections": (v1/*:: as any*/),
    "type": "MutationRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "HealthPageRepairMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "c864f4de78c8b69fab9e9b11a3a83eff",
    "id": null,
    "metadata": {},
    "name": "HealthPageRepairMutation",
    "operationKind": "mutation",
    "text": "mutation HealthPageRepairMutation(\n  $input: RepairAlbumInput!\n) {\n  repairAlbumIntegrity(input: $input) {\n    enqueuedTasks\n    resetPics\n  }\n}\n"
  }
};
})();

(node as any).hash = "718e2b2e91dfb4a869292c66680aa533";

export default node;
