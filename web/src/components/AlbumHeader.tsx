import { useEffect, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchQuery } from "react-relay";
import type { AlbumHeaderRandomAlbumQuery as AlbumHeaderRandomAlbumQueryType } from "./__generated__/AlbumHeaderRandomAlbumQuery.graphql";
import { RelayEnvironment } from "@/relay/RelayEnvironment";
import { graphql } from "relay-runtime";
import { useHeader } from "@/contexts/HeaderContext";
import Timestamp from "./Timestamp";
import { LayoutToggle } from "./LayoutToggle";
import type { LayoutConfig } from "./LayoutToggle";
import { Button } from "@animal-island/react";
import { Dices, Images } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { FavoriteHeart } from "./FavoriteHeart";

const AlbumHeaderRandomAlbumQuery = graphql`
  query AlbumHeaderRandomAlbumQuery($excludeIds: [String!]) {
    randomAlbum(excludeIds: $excludeIds) {
      id
    }
  }
`;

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
  const navigate = useNavigate();
  const titleInfo = `${title || pageTitle}`;

  const fetchAnotherRandomAlbum = useCallback(async () => {
    if (!albumId) return;
    try {
      const result = await fetchQuery<AlbumHeaderRandomAlbumQueryType>(
        RelayEnvironment,
        AlbumHeaderRandomAlbumQuery,
        { excludeIds: [albumId] },
      ).toPromise();
      const nextId = result?.randomAlbum?.id;
      if (nextId && nextId !== albumId) {
        await navigate({ to: "/album/$id", params: { id: nextId } });
      }
    } catch (error) {
      console.error("Failed to fetch another random album:", error);
    }
  }, [albumId, navigate]);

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
          type="text"
          size="small"
          className={cn("h-8 w-8 px-0")}
          onClick={fetchAnotherRandomAlbum}
          title="Another one (r)"
          aria-label="Another random album"
          icon={<Dices />}
        />
        <Button
          type={showThumbs ? "primary" : "text"}
          size="small"
          className={cn("h-8 w-8 px-0")}
          onClick={onToggleThumbs}
          title="Toggle page thumbnails"
          aria-label="Toggle page thumbnails"
          icon={<Images />}
        />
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
    fetchAnotherRandomAlbum,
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
