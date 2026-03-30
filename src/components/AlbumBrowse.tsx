import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql.ts";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql.ts";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql.ts";
import { generateDocPath } from "../utils.ts";
import Timestamp from "./Timestamp.tsx";
import AlbumImage from "./AlbumImage.tsx";
import Header from "./Header.tsx";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useBoolean, useResponsive } from "ahooks";
import { parentClz, wrapperClz, HEADER_HEIGHT } from "../constants.ts";
import { last } from "es-toolkit";
import { LayoutToggle } from "@/components/layout-toggle";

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
  const [windowHeight, setWindowHeight] = useState(() => window.innerHeight);
  const responsive = useResponsive();

  useEffect(() => {
    const handleResize = () => setWindowHeight(window.innerHeight);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const queryData = useLazyLoadQuery<AlbumBrowseQueryType>(AlbumBrowseQuery, {
    albumId: props.id,
  });
  const { data, hasNext, loadNext, isLoadingNext } = usePaginationFragment<
    AlbumImagesRefetchQuery,
    AlbumBrowseFragment$key
  >(AlbumBrowseFragment, queryData.node);
  const imageEdges = data!.images.edges;
  const [horizontal, { setTrue: setHorizontal, setFalse: setVertical }] =
    useBoolean();
  const [rtl, { setTrue: setRtl, setFalse: setLtr }] = useBoolean();

  const parentRef = useRef<HTMLDivElement>(null);

  // Check if screen is small
  const isSmallScreen = !responsive.lg;

  // Calculate available height for images
  const availableHeight = windowHeight - HEADER_HEIGHT;

  const onEndReached = useCallback(() => {
    loadNext(4);
  }, [loadNext]);

  const virtualizer = useVirtualizer({
    count: hasNext ? imageEdges.length + 1 : imageEdges.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => availableHeight,
    gap: 0,
    horizontal,
    overscan: 1,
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

  // Title info for small screen
  const titleInfo = `${data.title || data.pageTitle}`;

  return (
    <>
      <Header>
        <div className="flex items-center gap-2">
          {/* Hide title on small screens */}
          <div className="hidden lg:block font-medium">{titleInfo}</div>
          <div className="hidden lg:block">
            <Timestamp time={data.pageDate} />
          </div>
          <LayoutToggle
            layoutMode={horizontal ? "horizontal" : "vertical"}
            directionMode={rtl ? "rtl" : "ltr"}
            onLayoutChange={(mode) => {
              if (mode === "horizontal") {
                setHorizontal();
              } else {
                setVertical();
              }
            }}
            onDirectionChange={(mode) => {
              if (mode === "rtl") {
                setRtl();
              } else {
                setLtr();
              }
            }}
          />
        </div>
      </Header>
      <main
        ref={parentRef}
        className={parentClz}
        style={{ height: `${availableHeight}px` }}
      >
        {/* Show title on small screen at the top of content */}
        {isSmallScreen && (
          <div className="sticky top-0 bg-background border-b px-2 py-1 z-10 flex items-center justify-between">
            <span className="font-light text-sm">{data.count}&nbsp;</span>
            <div className="font-medium text-sm truncate">{titleInfo}</div>
            <Timestamp time={data.pageDate} />
          </div>
        )}
        <div
          className={wrapperClz}
          style={{
            height: isSmallScreen
              ? `${virtualizer.getTotalSize() - 40}px`
              : `${virtualizer.getTotalSize()}px`,
            width: horizontal ? `${virtualizer.getTotalSize()}px` : "100%",
          }}
        >
          {virtualItems.map((virtualItem) => {
            const edge = imageEdges[virtualItem.index];
            const style: CSSProperties = horizontal
              ? {
                  width: `${virtualItem.size}px`,
                  height: "100%",
                  transform: `translateX(${virtualItem.start}px)`,
                }
              : {
                  height: `${virtualItem.size}px`,
                  transform: `translateY(${virtualItem.start}px)`,
                };
            return (
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={style}
                key={virtualItem.index}
              >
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
