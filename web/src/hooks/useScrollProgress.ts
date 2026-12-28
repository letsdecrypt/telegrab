import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Virtualizer } from "@tanstack/react-virtual";
import { debounce } from "es-toolkit";
import {
  getProgress,
  saveProgress,
  cleanOldProgress,
  type AlbumProgress,
} from "@/stores/progressStore";

export function useScrollProgress<T extends Element | Window>(
  albumId: string,
  virtualizer: Virtualizer<T, Element>,
  startCursor: string | null | undefined,
) {
  const [loaded, setLoaded] = useState<{
    albumId: string;
    progress: AlbumProgress | null;
  } | null>(null);
  const [restoredAlbumId, setRestoredAlbumId] = useState<string | null>(null);
  const isRestoringRef = useRef(false);

  const savedProgress = loaded?.albumId === albumId ? loaded.progress : null;
  const isLoadingProgress = loaded?.albumId !== albumId;
  const hasRestoredScroll = restoredAlbumId === albumId;
  const setHasRestoredScroll = useCallback(
    (restored: boolean) => {
      setRestoredAlbumId(restored ? albumId : null);
    },
    [albumId],
  );

  // Load saved progress on mount / album change. Loading state is derived from
  // the loaded album id so changing albums never sets state synchronously in an
  // effect.
  useEffect(() => {
    let cancelled = false;
    isRestoringRef.current = false;
    getProgress(albumId)
      .then((progress) => {
        if (!cancelled) {
          setLoaded({ albumId, progress: progress ?? null });
        }
      })
      .catch((error) => {
        console.error("Failed to load progress:", error);
        if (!cancelled) {
          setLoaded({ albumId, progress: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [albumId]);

  // Clean old progress once per session
  useEffect(() => {
    cleanOldProgress(1000).catch(console.error);
  }, []);

  // Debounced progress saving
  const saveProgressDebounced = useMemo(
    () =>
      debounce((index: number, cursor: string) => {
        saveProgress({ albumId, index, cursor }).catch(console.error);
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

  return {
    savedProgress,
    isLoadingProgress,
    hasRestoredScroll,
    setHasRestoredScroll,
    isRestoringRef,
  };
}
