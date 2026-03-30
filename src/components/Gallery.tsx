import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql.ts";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql.ts";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql.ts";
import Album from "./Album.tsx";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef } from "react";
import { useBoolean, useResponsive } from "ahooks";
import Header from "./Header.tsx";
import { parentClz } from "../constants.ts";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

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
      nodes {
        docId
      }
    }
  }
`;

// Get columns based on responsive info (from large to small)
function getColumns(responsive: Record<string, boolean>): number {
  if (responsive.xxl) return 6;
  if (responsive.xl) return 5;
  if (responsive.lg) return 4;
  if (responsive.md) return 3;
  if (responsive.sm) return 3;
  if (responsive.xs) return 2;
  return 2;
}

function Gallery() {
  const [desc, { setTrue: setDesc, setFalse: setAsc }] = useBoolean(true);
  const responsive = useResponsive();
  const containerRef = useRef<HTMLDivElement>(null);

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

  const parentRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    // Only load more when user scrolls near the end
    if (hasNext && !isLoadingNext && lastVisibleIndex >= rowCount - 2) {
      loadNext(12);
    }
  }, [hasNext, isLoadingNext, lastVisibleIndex, rowCount, loadNext]);

  return (
    <>
      <Header>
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
        </div>
      </Header>
      <main ref={parentRef} className={parentClz}>
        <div
          ref={containerRef}
          className="grid gap-4"
          style={{
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            height: `${virtualizer.getTotalSize()}px`,
          }}
        >
          {virtualItems.map((virtualRow) => {
            const rowStartIndex = virtualRow.index * columns;
            const rowItems = albumEdges.slice(
              rowStartIndex,
              rowStartIndex + columns,
            );

            return rowItems.map((edge, colIndex) => {
              const itemIndex = rowStartIndex + colIndex;
              const isLoaderRow = itemIndex >= albumEdges.length;

              if (isLoaderRow) {
                if (hasNext && !isLoadingNext) {
                  return (
                    <div
                      key="loader"
                      className="flex items-center justify-center h-full text-muted-foreground"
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
                  style={{
                    height: `${virtualRow.size}px`,
                  }}
                >
                  {edge?.node ? <Album album={edge.node} /> : null}
                </div>
              );
            });
          })}
        </div>
      </main>
    </>
  );
}

export default Gallery;
