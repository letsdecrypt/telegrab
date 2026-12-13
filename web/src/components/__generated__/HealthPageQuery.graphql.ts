/**
 * @generated SignedSource<<ddb4912cb2a65c2f802a6a1b8a702248>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type HealthPageQuery$variables = Record<PropertyKey, never>;
export type HealthPageQuery$data = {
  readonly integrityReport: {
    readonly checkedAlbums: number;
    readonly corruptImages: number;
    readonly missingImages: number;
    readonly problemAlbums: ReadonlyArray<{
      readonly corrupt: number;
      readonly id: string;
      readonly missing: number;
      readonly title: string | null | undefined;
      readonly total: number;
      readonly unverified: number;
    }>;
  };
};
export type HealthPageQuery = {
  response: HealthPageQuery$data;
  variables: HealthPageQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "IntegrityReport",
    "kind": "LinkedField",
    "name": "integrityReport",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "checkedAlbums",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "missingImages",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "corruptImages",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "concreteType": "AlbumIntegrity",
        "kind": "LinkedField",
        "name": "problemAlbums",
        "plural": true,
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
            "name": "title",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "missing",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "corrupt",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "unverified",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "total",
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
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "HealthPageQuery",
    "selections": (v0/*:: as any*/),
    "type": "QueryRoot",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "HealthPageQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "a3c5fea7e7d734ff945e0a427e8fa01c",
    "id": null,
    "metadata": {},
    "name": "HealthPageQuery",
    "operationKind": "query",
    "text": "query HealthPageQuery {\n  integrityReport {\n    checkedAlbums\n    missingImages\n    corruptImages\n    problemAlbums {\n      id\n      title\n      missing\n      corrupt\n      unverified\n      total\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "c0f4277adfd363a97cd9db8796392534";

export default node;
