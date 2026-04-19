import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql";
import Album from "./Album";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef } from "react";
import { useBoolean, useResponsive } from "ahooks";
import { HEADER_HEIGHT, parentClz } from "../constants";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import useWindowHeight from "@/hooks/useWindowHeight";
import AddAlbumButton from "./AddAlbumButton";
import { useHeader } from "../contexts/HeaderContext";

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

// Get columns based on responsive info (from large to small)
function getColumns(responsive: Record<string, boolean>): number {
  if (responsive.xxl) return 7;
  if (responsive.xl) return 6;
  if (responsive.lg) return 5;
  if (responsive.md) return 4;
  if (responsive.sm) return 3;
  if (responsive.xs) return 2;
  return 2;
}

function Gallery() {
  const [desc, { setTrue: setDesc, setFalse: setAsc }] = useBoolean(true);
  const windowHeight = useWindowHeight();
  const responsive = useResponsive();
  const containerRef = useRef<HTMLDivElement>(null);
  const parentRef = useRef<HTMLDivElement>(null);
  const { setHeaderContent } = useHeader();

  // Set header content via context
  useEffect(() => {
    setHeaderContent(
      <div className="flex items-center gap-4">
        <Button variant="ghost">
          <Link to="/search">Search</Link>
        </Button>
        <div className="flex items-center gap-2">
          <Switch
            id="desc-mode"
            checked={desc}
            onCheckedChange={(checked) => {
              if (checked) {
                setDesc();
              } else {
                setAsc();
              }
            }}
          />
          <label htmlFor="desc-mode" className="text-sm cursor-pointer">
            Desc
          </label>
        </div>
      </div>,
    );
  }, [desc, setDesc, setAsc, setHeaderContent]);

  const queryData = useLazyLoadQuery<GalleryQueryType>(GalleryQuery, {
    order: desc ? "DESC" : "ASC",
  });
  const { data, hasNext, loadNext, isLoadingNext } = usePaginationFragment<
    GalleryAlbumsRefetchQuery,
    GalleryAlbumsFragment$key
  >(GalleryAlbumsFragment, queryData);
  const albumEdges = data.albums.edges;

  const columns = getColumns(responsive);
  const rowHeight = 380;

  const totalItems = hasNext ? albumEdges.length + 1 : albumEdges.length;
  const rowCount = Math.ceil(totalItems / columns);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    gap: 4,
    overscan: 3,
    useFlushSync: false,
  });

  // Use virtualizer's state instead of getVirtualItems() to avoid infinite loop
  const virtualItems = virtualizer.getVirtualItems();
  const lastVisibleIndex = virtualizer.range?.endIndex ?? -1;
  // Calculate available height for images
  const availableHeight = windowHeight - HEADER_HEIGHT;

  useEffect(() => {
    // Only load more when user scrolls near the end
    if (hasNext && !isLoadingNext && lastVisibleIndex >= rowCount - 2) {
      loadNext(columns * 2);
    }
  }, [hasNext, isLoadingNext, lastVisibleIndex, rowCount, columns, loadNext]);

  return (
    <>
      <main
        ref={parentRef}
        className={parentClz}
        style={{ height: `${availableHeight}px` }}
      >
        <div
          ref={containerRef}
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
                          加载更多...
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
                      {edge?.node ? <Album album={edge.node} /> : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </main>
      <AddAlbumButton />
    </>
  );
}

export default Gallery;
