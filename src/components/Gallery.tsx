import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql.ts";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql.ts";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql.ts";
import Album from "./Album.tsx";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type CSSProperties, useCallback, useEffect, useRef } from "react";
import { useBoolean } from "ahooks";
import Header from "./Header.tsx";
import { albumClz, parentClz, wrapperClz } from "../constants.ts";
import { last } from "es-toolkit";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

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
function Gallery() {
  const [desc, { setTrue: setDesc, setFalse: setAsc }] = useBoolean(true);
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
  const onEndReached = useCallback(() => {
    loadNext(12);
  }, [loadNext]);
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: hasNext ? albumEdges.length + 1 : albumEdges.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 400,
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
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              name="desc"
              type="checkbox"
              className="accent-primary"
              onChange={(evt) => {
                const { checked } = evt.target;
                if (checked) {
                  setDesc();
                } else {
                  setAsc();
                }
              }}
              checked={desc}
            />
            <span>Desc</span>
          </label>
        </div>
      </Header>
      <main ref={parentRef} className={parentClz}>
        <div
          className={wrapperClz}
          style={{
            height: `${virtualizer.getTotalSize()}px`,
          }}
        >
          {virtualItems.map((virtualItem) => {
            const edge = albumEdges[virtualItem.index];
            const style: CSSProperties = {
              height: `${virtualItem.size}px`,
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
