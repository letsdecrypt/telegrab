import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql.ts";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql.ts";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql.ts";
import Album from "./Album.tsx";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { useBoolean } from "ahooks";
import Header from "./Header.tsx";
import { albumClz, parentClz, wrapperClz } from "../constants.ts";
import { last } from "es-toolkit";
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

// Responsive breakpoints for columns
const BREAKPOINTS = [
  { minWidth: 0, columns: 2, rowHeight: 280 },
  { minWidth: 640, columns: 3, rowHeight: 320 },
  { minWidth: 768, columns: 3, rowHeight: 360 },
  { minWidth: 1024, columns: 4, rowHeight: 380 },
  { minWidth: 1280, columns: 5, rowHeight: 400 },
  { minWidth: 1536, columns: 6, rowHeight: 420 },
];

function getLayoutConfig(width: number) {
  const config = BREAKPOINTS.find((bp) => width >= bp.minWidth);
  return config ?? BREAKPOINTS[0];
}

function Gallery() {
  const [desc, { setTrue: setDesc, setFalse: setAsc }] = useBoolean(true);
  const [containerWidth, setContainerWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const queryData = useLazyLoadQuery<GalleryQueryType>(GalleryQuery, {
    order: desc ? "DESC" : "ASC",
  });
  const {
    data,
    hasNext,
    loadNext,
    isLoadingNext,
  } = usePaginationFragment<
    GalleryAlbumsRefetchQuery,
    GalleryAlbumsFragment$key
  >(GalleryAlbumsFragment, queryData);
  const albumEdges = data.albums.edges;

  const layoutConfig = getLayoutConfig(containerWidth);
  const columns = layoutConfig.columns;
  const rowHeight = layoutConfig.rowHeight;

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const onEndReached = useCallback(() => {
    loadNext(12);
  }, [loadNext]);
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: hasNext ? albumEdges.length + 1 : albumEdges.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    gap: 10,
    overscan: 1,
    useFlushSync: false,
  });
  const virtualItems = virtualizer.getVirtualItems();
  useEffect(() => {
    const lastItem = last(virtualItems);

    if (!lastItem) {
      return;
    }

    if (lastItem.index >= albumEdges.length - 1 && hasNext && !isLoadingNext) {
      onEndReached();
    }
  }, [hasNext, onEndReached, albumEdges.length, isLoadingNext, virtualItems]);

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
          className={wrapperClz}
          style={{
            height: `${virtualizer.getTotalSize()}px`,
          }}
        >
          {virtualItems.map((virtualItem) => {
            const edge = albumEdges[virtualItem.index];
            const style: CSSProperties = {
              height: `${virtualItem.size}px`,
              width: `${100 / columns}%`,
              transform: `translateY(${virtualItem.start}px)`,
            };
            return (
              <div className={albumClz} style={style} key={virtualItem.index}>
                {isLoadingNext ? (
                  hasNext ? (
                    "Loading more..."
                  ) : (
                    "Nothing more to load"
                  )
                ) : edge?.node ? (
                  <Album album={edge.node} />
                ) : (
                  "Load More"
                )}
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}

export default Gallery;
