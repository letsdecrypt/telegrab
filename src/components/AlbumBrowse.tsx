import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql.ts";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql.ts";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql.ts";
import { generateDocPath } from "../utils.ts";
import Timestamp from "./Timestamp.tsx";
import AlbumImage from "./AlbumImage.tsx";
import Header from "./Header.tsx";
import { type CSSProperties, useCallback, useEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useBoolean } from "ahooks";
import { parentClz, wrapperClz } from "../constants.ts";
import { last } from "es-toolkit";
import { Button } from "@/components/ui/button";

const AlbumBrowseQuery = graphql`
  query AlbumBrowseQuery($albumId: String!) {
    node(id: $albumId) {
      ...AlbumBrowseFragment
    }
  }
`;

const AlbumBrowseFragment = graphql`
  fragment AlbumBrowseFragment on Album
  @argumentDefinitions(
    after: { type: "String" }
    before: { type: "String" }
    first: { type: "Int", defaultValue: 4 }
    last: { type: "Int" }
  )
  @refetchable(queryName: "AlbumImagesRefetchQuery") {
    pageTitle
    pageDate
    title
    url
    count
    images(after: $after, before: $before, first: $first, last: $last)
      @connection(key: "AlbumBrowseFragment_images") {
      pageInfo {
        hasPreviousPage
        hasNextPage
        startCursor
        endCursor
      }
      edges {
        node {
          id
          ...AlbumImageFragment
        }
      }
    }
  }
`;

type Props = {
  id: string;
};
function AlbumBrowse(props: Props) {
  const queryData = useLazyLoadQuery<AlbumBrowseQueryType>(AlbumBrowseQuery, {
    albumId: props.id,
  });
  const {
    data,
    hasNext,
    loadNext,
    isLoadingNext,
  } = usePaginationFragment<AlbumImagesRefetchQuery, AlbumBrowseFragment$key>(
    AlbumBrowseFragment,
    queryData.node,
  );
  const imageEdges = data!.images.edges;
  const [horizontal, { setTrue: setHorizontal, setFalse: setVertical }] =
    useBoolean();
  const [rtl, { setTrue: setRtl, setFalse: setLtr }] = useBoolean();
  const onEndReached = useCallback(() => {
    loadNext(4);
  }, [loadNext]);
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: hasNext ? imageEdges.length + 1 : imageEdges.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 400,
    gap: 10,
    horizontal,
    overscan: 4,
    isRtl: rtl,
    useFlushSync: false,
  });
  const virtualItems = virtualizer.getVirtualItems();
  useEffect(() => {
    const lastItem = last(virtualItems);

    if (!lastItem) {
      return;
    }

    if (lastItem.index >= imageEdges.length - 1 && hasNext && !isLoadingNext) {
      onEndReached();
    }
  }, [hasNext, onEndReached, imageEdges.length, isLoadingNext, virtualItems]);
  if (!data) {
    return <div>Empty Content</div>;
  }
  const docPath = generateDocPath({ url: data.url })!;
  return (
    <>
      <Header>
        <div className="flex items-center gap-4">
          <div className="font-medium">
            {data.title || data.pageTitle}({data.count})
          </div>
          <Timestamp time={data.pageDate} />
          <div className="flex items-center gap-2">
            <Button
              variant={horizontal ? "default" : "ghost"}
              size="sm"
              onClick={setHorizontal}
            >
              Horizontal
            </Button>
            <Button
              variant={!horizontal ? "default" : "ghost"}
              size="sm"
              onClick={setVertical}
            >
              Vertical
            </Button>
            <Button
              variant={rtl ? "default" : "ghost"}
              size="sm"
              onClick={setRtl}
            >
              RTL
            </Button>
            <Button
              variant={!rtl ? "default" : "ghost"}
              size="sm"
              onClick={setLtr}
            >
              LTR
            </Button>
          </div>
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
            const edge = imageEdges[virtualItem.index];
            const style: CSSProperties = {
              height: `${virtualItem.size}px`,
              transform: `translateY(${virtualItem.start}px)`,
            };
            return (
              <div className="absolute" style={style} key={virtualItem.index}>
                {isLoadingNext ? (
                  hasNext ? (
                    "Loading more..."
                  ) : (
                    "Nothing more to load"
                  )
                ) : edge?.node ? (
                  <AlbumImage image={edge.node} docPath={docPath} />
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

export default AlbumBrowse;
