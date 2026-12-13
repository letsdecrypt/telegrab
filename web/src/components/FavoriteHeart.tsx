import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFavorite } from "@/hooks/useFavorite";

type Props = {
  albumId: string;
  title: string;
  className?: string;
};

/**
 * Heart toggle for the local (IndexedDB) favorites list. Used both as a
 * gallery card overlay and in the album page header.
 */
export function FavoriteHeart({ albumId, title, className }: Props) {
  const { favorite, toggle } = useFavorite(albumId, title);
  return (
    <button
      className={cn(
        "rounded-full p-1.5 bg-background/80 shadow-sm transition-colors",
        favorite
          ? "text-destructive"
          : "text-muted-foreground hover:text-foreground",
        className,
      )}
      title={favorite ? "Remove from favorites" : "Add to favorites"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }}
    >
      <Heart
        className="h-4 w-4"
        fill={favorite ? "currentColor" : "none"}
      />
    </button>
  );
}

export default FavoriteHeart;
