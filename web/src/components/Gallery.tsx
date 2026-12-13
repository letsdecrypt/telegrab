import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql";
import type { AlbumFragment$key } from "./__generated__/AlbumFragment.graphql";
import Album from "./Album";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useState } from "react";
import { useSsrSafeResponsive } from "@/hooks/useSsrSafeResponsive";
import { useClientOnly } from "@/hooks/useClientOnly";
import { HEADER_HEIGHT, parentClz } from "../constants";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, SquareCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import AddAlbumButton from "./AddAlbumButton";
import { useHeader } from "../contexts/HeaderContext";
import { getColumns, GALLERY_ROW_HEIGHT, GALLERY_PAGE_SIZE } from "@/utils";
import { GalleryBulkActions } from "./GalleryBulkActions";

const GalleryQuery = graphql`
  query GalleryQuery($order: SortOrder) {
    ...GalleryAlbumsFragment @arguments(order: $order)
  }
`;

const GalleryAlbumsFragment = graphql`
  fragment GalleryAlbumsFragment on QueryRoot
  @argumentDefinitions(
    after: { type: "String" }
    before: { type: "String" }
    first: { type: "Int", defaultValue: 12 }
    last: { type: "Int" }
    order: { type: "SortOrder" }
  )
  @refetchable(queryName: "GalleryAlbumsRefetchQuery") {
    albums(
      after: $after
      before: $before
      first: $first
      last: $last
      order: $order
    ) @connection(key: "GalleryAlbumsFragment_albums") {
      pageInfo {
        hasPreviousPage
        hasNextPage
        startCursor
        endCursor
      }
      edges {
        node {
          id
          ...AlbumFragment
        }
      }
    }
  }
`;

function GalleryVirtualizedContent({
  albumEdges,
  hasNext,
  loadNext,
  isLoadingNext,
  responsive,
  selectionMode,
  selectedIds,
  onToggleSelect,
}: {
  albumEdges: ReadonlyArray<{
    node: (AlbumFragment$key & { id: string }) | null;
  }>;
  hasNext: boolean;
  loadNext: (count: number) => void;
  isLoadingNext: boolean;
  responsive: Record<string, boolean>;
  selectionMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
}) {
  const columns = getColumns(responsive);
  const rowHeight = GALLERY_ROW_HEIGHT;

  const totalItems = hasNext ? albumEdges.length + 1 : albumEdges.length;
  const rowCount = Math.ceil(totalItems / columns);

  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => rowHeight,
    gap: 4,
    overscan: 3,
    useFlushSync: false,
    scrollMargin: HEADER_HEIGHT,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const lastVisibleIndex = virtualizer.range?.endIndex ?? -1;

  useEffect(() => {
    if (hasNext && !isLoadingNext && lastVisibleIndex >= rowCount - 2) {
      loadNext(GALLERY_PAGE_SIZE);
    }
  }, [hasNext, isLoadingNext, lastVisibleIndex, rowCount, loadNext]);

  return (
    <main
      className={cn(parentClz, "overflow-visible")}
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
        }}
      >
        {virtualItems.map((virtualRow, idx) => {
          const rowStartIndex = virtualRow.index * columns;
          const rowItems = albumEdges.slice(
            rowStartIndex,
            rowStartIndex + columns,
          );
          return (
            <div
              key={virtualRow.key}
              className="flex gap-2 md:gap-4"
              style={{
                height: `${virtualRow.size}px`,
                transform: `translateY(${
                  virtualRow.start - idx * virtualRow.size
                }px)`,
              }}
            >
              {rowItems.map((edge, colIndex) => {
                const itemIndex = rowStartIndex + colIndex;
                const isLoaderRow = itemIndex >= albumEdges.length;

                if (isLoaderRow) {
                  if (hasNext && !isLoadingNext) {
                    return (
                      <div
                        key="loader"
                        className="flex items-center justify-center h-full text-muted-foreground"
                        style={{
                          height: `${virtualRow.size}px`,
                        }}
                      >
                        Loading more...
                      </div>
                    );
                  }
                  return null;
                }
                return (
                  <div
                    key={edge?.node?.id ?? itemIndex}
                    className="flex-1 w-0 shrink-0"
                    style={{
                      height: `${virtualRow.size}px`,
                    }}
                  >
                    {edge?.node ? (
                      <Album
                        album={edge.node}
                        selectionMode={selectionMode}
                        isSelected={selectedIds.has(edge.node.id)}
                        onToggleSelect={onToggleSelect}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </main>
  );
}

function Gallery() {
  const isClient = useClientOnly();
  const responsive = useSsrSafeResponsive();
  const { setHeaderContent } = useHeader();
  const [desc, setDesc] = useState(true);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  useEffect(() => {
    setHeaderContent(
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/search">Search</Link>
        </Button>
        <Button
          variant={selectionMode ? "secondary" : "ghost"}
          size="sm"
          onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
          title="Toggle selection mode"
        >
          <SquareCheck className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDesc((prev) => !prev)}
          title={
            desc
              ? "ID Descending (Newest First)"
              : "ID Ascending (Oldest First)"
          }
        >
          {desc ? (
            <ArrowDown className="h-4 w-4" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </Button>
      </div>,
    );
  }, [desc, setHeaderContent]);

  const queryData = useLazyLoadQuery<GalleryQueryType>(GalleryQuery, {
    order: desc ? "DESC" : "ASC",
  });
  const { data, hasNext, loadNext, isLoadingNext } = usePaginationFragment<
    GalleryAlbumsRefetchQuery,
    GalleryAlbumsFragment$key
  >(GalleryAlbumsFragment, queryData);
  const albumEdges = data.albums.edges;

  // SSR: render simple grid without virtualizer (requires window)
  if (!isClient) {
    return (
      <>
        <main
          className={cn(parentClz, "overflow-visible")}
          style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 md:gap-4 p-2">
            {albumEdges.map((edge) =>
              edge?.node ? (
                <Album key={edge.node.id} album={edge.node} />
              ) : null,
            )}
          </div>
        </main>
        <AddAlbumButton />
      </>
    );
  }

  return (
    <>
      {albumEdges.length === 0 && !isLoadingNext ? (
        <div
          className={cn(parentClz, "overflow-visible")}
          style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
        >
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
            <p className="text-lg">No albums yet</p>
            <p className="text-sm">Add an album to get started</p>
          </div>
        </div>
      ) : (
        <GalleryVirtualizedContent
          albumEdges={albumEdges}
          hasNext={hasNext}
          loadNext={loadNext}
          isLoadingNext={isLoadingNext}
          responsive={responsive}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />
      )}
      {selectionMode && (
        <GalleryBulkActions selectedIds={selectedIds} onDone={exitSelection} />
      )}
      <AddAlbumButton />
    </>
  );
}

export default Gallery;
