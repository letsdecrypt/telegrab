import { useCallback, useEffect, useState } from "react";
import { isFavorite, setFavorite } from "@/stores/favoritesStore";

/**
 * Local favorite state for one album, backed by IndexedDB. The initial
 * check is async; toggles are optimistic and persisted.
 */
export function useFavorite(albumId: string, title: string) {
  const [favorite, setFavoriteState] = useState(false);

  useEffect(() => {
    let alive = true;
    isFavorite(albumId)
      .then((fav) => {
        if (alive) setFavoriteState(fav);
      })
      .catch((e) => console.error("Failed to load favorite state:", e));
    return () => {
      alive = false;
    };
  }, [albumId]);

  const toggle = useCallback(() => {
    setFavoriteState((prev) => {
      const next = !prev;
      setFavorite(albumId, title, next).catch((e) =>
        console.error("Failed to persist favorite:", e),
      );
      return next;
    });
  }, [albumId, title]);

  return { favorite, toggle };
}
