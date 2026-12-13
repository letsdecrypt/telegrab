import { useEffect, useCallback } from "react";
import { useHeader } from "@/contexts/HeaderContext";
import Timestamp from "./Timestamp";
import { LayoutToggle } from "./LayoutToggle";
import type { LayoutConfig } from "./LayoutToggle";
import { Button } from "@/components/ui/button";
import { Images } from "lucide-react";
import { cn } from "@/lib/utils";
import { FavoriteHeart } from "./FavoriteHeart";

interface AlbumHeaderProps {
  count: number;
  albumId?: string;
  title: string | null | undefined;
  pageTitle: string | null | undefined;
  pageDate: string | null | undefined;
  layoutConfig?: LayoutConfig;
  onLayoutChange?: (mode: "horizontal" | "vertical") => void;
  onDirectionChange?: (mode: "ltr" | "rtl") => void;
  onDoublePageChange?: (enabled: boolean) => void;
  showThumbs?: boolean;
  onToggleThumbs?: () => void;
}

export function AlbumHeader({
  count,
  albumId,
  title,
  pageTitle,
  pageDate,
  layoutConfig,
  onLayoutChange,
  onDirectionChange,
  onDoublePageChange,
  showThumbs,
  onToggleThumbs,
}: AlbumHeaderProps) {
  const { setHeaderContent } = useHeader();
  const titleInfo = `${title || pageTitle}`;

  const handleLayoutChange = useCallback(
    (mode: "horizontal" | "vertical") => {
      onLayoutChange?.(mode);
    },
    [onLayoutChange],
  );

  const handleDirectionChange = useCallback(
    (mode: "ltr" | "rtl") => {
      onDirectionChange?.(mode);
    },
    [onDirectionChange],
  );

  useEffect(() => {
    if (!pageDate) return;

    setHeaderContent(
      <div className="flex items-center gap-2">
        <div className="hidden lg:block font-medium">
          {titleInfo} <small>{count}p</small>
        </div>
        <div className="hidden lg:block">
          <Timestamp time={pageDate} />
        </div>
        {albumId && (
          <FavoriteHeart
            albumId={albumId}
            title={title || pageTitle || ""}
          />
        )}
        <Button
          variant={showThumbs ? "secondary" : "ghost"}
          size="sm"
          className={cn("h-8 w-8 px-0")}
          onClick={onToggleThumbs}
          title="Toggle page thumbnails"
        >
          <Images className="h-4 w-4" />
        </Button>
        <LayoutToggle
          layoutMode={layoutConfig?.layoutMode ?? "vertical"}
          directionMode={layoutConfig?.directionMode ?? "ltr"}
          doublePage={layoutConfig?.doublePage ?? false}
          onLayoutChange={handleLayoutChange}
          onDirectionChange={handleDirectionChange}
          onDoublePageChange={(v) => onDoublePageChange?.(v)}
        />
      </div>,
    );
  }, [
    titleInfo,
    title,
    pageTitle,
    albumId,
    count,
    pageDate,
    layoutConfig?.layoutMode,
    layoutConfig?.directionMode,
    layoutConfig?.doublePage,
    showThumbs,
    setHeaderContent,
    handleLayoutChange,
    handleDirectionChange,
    onDoublePageChange,
    onToggleThumbs,
  ]);

  return null;
}

interface AlbumHeaderContentProps {
  title: string | null | undefined;
  pageTitle: string | null | undefined;
  pageDate: string | null | undefined;
  count: number | null | undefined;
}

/**
 * Small screen header content - shows title info at the top of content
 */
export function AlbumHeaderContent({
  title,
  pageTitle,
  pageDate,
  count,
}: AlbumHeaderContentProps) {
  const titleInfo = `${title || pageTitle}`;

  if (!pageDate) return null;

  return (
    <div className="sticky top-0 bg-background border-b px-2 py-1 z-10">
      <div className="flex items-center justify-between">
        <span className="font-light text-sm">
          <span className="font-bold">Pages:</span> {count}
        </span>
        <span>
          <span className="font-bold">Date:</span> <Timestamp time={pageDate} />
        </span>
      </div>
      <div className="font-medium text-sm">{titleInfo}</div>
    </div>
  );
}
