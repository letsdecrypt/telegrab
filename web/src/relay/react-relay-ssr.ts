/**
 * ESM wrapper for react-relay during SSR.
 * Uses Node's createRequire to load the CJS module natively,
 * then re-exports both default and all named exports.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const mod = require("react-relay");

export default mod;
export const {
  RelayEnvironmentProvider,
  useFragment,
  useLazyLoadQuery,
  useMutation,
  usePaginationFragment,
  usePreloadedQuery,
  useRefetchableFragment,
  useRelayEnvironment,
  fetchQuery,
  graphql,
  useSubscription,
} = mod;
