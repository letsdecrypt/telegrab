import { useEffect, useMemo, useRef, useState } from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import { debounce } from "es-toolkit";
import {
  getProgress,
  saveProgress,
  cleanOldProgress,
  type AlbumProgress,
} from "@/stores/progressStore";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useScrollProgress<T extends Element | Window>(
  albumId: string,
  virtualizer: Virtualizer<T, any>,
  startCursor: string | null | undefined,
) {
  const [savedProgress, setSavedProgress] = useState<AlbumProgress | null>(
    null,
  );
  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [hasRestoredScroll, setHasRestoredScroll] = useState(false);
  const isRestoringRef = useRef(false);

  // Load saved progress on mount
  useEffect(() => {
    async function loadSavedProgress() {
      try {
        const progress = await getProgress(albumId);
        if (progress) {
          setSavedProgress(progress);
        }
      } catch (error) {
        console.error("Failed to load progress:", error);
      } finally {
        setIsLoadingProgress(false);
      }
    }
    loadSavedProgress();
  }, [albumId]);

  // Clean old progress once per session
  useEffect(() => {
    cleanOldProgress(1000).catch(console.error);
  }, []);

  // Debounced progress saving
  const saveProgressDebounced = useMemo(
    () =>
      debounce((index: number, cursor: string) => {
        saveProgress({
          albumId,
          index,
          cursor,
          updatedAt: Date.now(),
        }).catch(console.error);
      }, 500),
    [albumId],
  );

  // Save progress on scroll
  useEffect(() => {
    if (isLoadingProgress) return;

    const handleScroll = () => {
      const virtualItems = virtualizer.getVirtualItems();
      const firstVisible = virtualItems[0];
      if (firstVisible && startCursor) {
        saveProgressDebounced(firstVisible.index, startCursor);
      }
    };

    const el = virtualizer.options.getScrollElement();
    el?.addEventListener("scroll", handleScroll, { passive: true });
    return () => el?.removeEventListener("scroll", handleScroll);
  }, [isLoadingProgress, virtualizer, startCursor, saveProgressDebounced]);

  // Reset state when album changes
  useEffect(() => {
    setHasRestoredScroll(false);
    setSavedProgress(null);
    setIsLoadingProgress(true);
    isRestoringRef.current = false;
  }, [albumId]);

  return {
    savedProgress,
    isLoadingProgress,
    hasRestoredScroll,
    setHasRestoredScroll,
    isRestoringRef,
  };
}
