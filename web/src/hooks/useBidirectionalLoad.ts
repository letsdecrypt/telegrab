import { useCallback, useEffect, type RefObject } from "react";
import type { VirtualItem } from "@tanstack/react-virtual";

export function useBidirectionalLoad(
  virtualItems: VirtualItem[],
  imageEdgesLength: number,
  hasNext: boolean,
  hasPrevious: boolean,
  isLoadingNext: boolean,
  isLoadingPrevious: boolean,
  loadNext: (count: number) => void,
  loadPrevious: (count: number) => void,
  isRestoring: RefObject<boolean>,
) {
  const onEndReached = useCallback(() => {
    if (hasNext && !isLoadingNext && !isRestoring.current) {
      loadNext(10);
    }
  }, [hasNext, isLoadingNext, loadNext, isRestoring]);

  const onStartReached = useCallback(() => {
    if (hasPrevious && !isLoadingPrevious) {
      loadPrevious(10);
    }
  }, [hasPrevious, isLoadingPrevious, loadPrevious]);

  useEffect(() => {
    if (imageEdgesLength === 0 || isRestoring.current) return;

    const firstItem = virtualItems[0];
    const lastItem = virtualItems[virtualItems.length - 1];

    if (!firstItem || !lastItem) return;

    if (lastItem.index >= imageEdgesLength - 2) {
      onEndReached();
    }

    if (firstItem.index <= 2) {
      onStartReached();
    }
  }, [
    virtualItems,
    imageEdgesLength,
    onEndReached,
    onStartReached,
    isRestoring,
  ]);

  return { onEndReached, onStartReached };
}
