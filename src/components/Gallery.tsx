import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql";
import Album from "./Album";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef, useState } from "react";
import { useResponsive } from "ahooks";
import { HEADER_HEIGHT, parentClz } from "../constants";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown } from "lucide-react";
import useWindowHeight from "@/hooks/useWindowHeight";
import AddAlbumButton from "./AddAlbumButton";
import { useHeader } from "../contexts/HeaderContext";
import { getColumns, GALLERY_ROW_HEIGHT, GALLERY_PAGE_SIZE } from "@/utils";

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

function Gallery() {
  const windowHeight = useWindowHeight();
  const responsive = useResponsive();
  const containerRef = useRef<HTMLDivElement>(null);
  const parentRef = useRef<HTMLDivElement>(null);
  const { setHeaderContent } = useHeader();
  const [desc, setDesc] = useState(true);

  // Set header content via context
  useEffect(() => {
    setHeaderContent(
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/search">Search</Link>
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

  const columns = getColumns(responsive);
  const rowHeight = GALLERY_ROW_HEIGHT;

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
      loadNext(GALLERY_PAGE_SIZE);
    }
  }, [hasNext, isLoadingNext, lastVisibleIndex, rowCount, loadNext]);

  return (
    <>
      {albumEdges.length === 0 && !isLoadingNext ? (
        <div className={parentClz} style={{ height: `${availableHeight}px` }}>
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
            <p className="text-lg">No albums yet</p>
            <p className="text-sm">Add an album to get started</p>
          </div>
        </div>
      ) : (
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
                        {edge?.node ? <Album album={edge.node} /> : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </main>
      )}
      <AddAlbumButton />
    </>
  );
}

export default Gallery;
