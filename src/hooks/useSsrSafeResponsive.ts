import { useResponsive } from "ahooks";

/**
 * SSR-safe wrapper around ahooks' useResponsive.
 * useResponsive() returns undefined during SSR; this normalizes it to an empty object
 * so callers can safely access properties like responsive.xxl.
 */
export function useSsrSafeResponsive(): Record<string, boolean> {
  const responsive = useResponsive();
  return responsive ?? {};
}
