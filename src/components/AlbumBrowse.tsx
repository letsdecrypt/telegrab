import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql";
import { generateDocPath } from "@/utils";
import Timestamp from "./Timestamp";
import AlbumImage from "./AlbumImage";
import { useCallback, useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLocalStorageState, useResponsive } from "ahooks";
import { parentClz, wrapperClz, HEADER_HEIGHT } from "@/constants";
import { last } from "es-toolkit";
import { type LayoutConfig, LayoutToggle } from "@/components/LayoutToggle";
import useWindowHeight from "@/hooks/useWindowHeight";
import { Button } from "@/components/ui/button";
import { ArrowUpToLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHeader } from "@/contexts/HeaderContext";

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
    first: { type: "Int", defaultValue: 10 }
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
  const windowHeight = useWindowHeight();
  const responsive = useResponsive();
  const { setHeaderContent } = useHeader();

  const queryData = useLazyLoadQuery<AlbumBrowseQueryType>(AlbumBrowseQuery, {
    albumId: props.id,
  });
  const { data, hasNext, loadNext, isLoadingNext } = usePaginationFragment<
    AlbumImagesRefetchQuery,
    AlbumBrowseFragment$key
  >(AlbumBrowseFragment, queryData.node);
  const imageEdges = data!.images.edges;
  const [layoutConfig, setLayoutConfig] = useLocalStorageState<LayoutConfig>(
    "layoutConfig",
    {
      defaultValue: {
        layoutMode: "vertical",
        directionMode: "ltr",
      },
      listenStorageChange: true,
    },
  );
  const [isVisible, setIsVisible] = useState(false);

  // Check if screen is small
  const isSmallScreen = !responsive.lg;

  // Calculate available height for images
  const availableHeight = windowHeight - HEADER_HEIGHT;

  // Set header content via context
  useEffect(() => {
    if (!data) return;

    const titleInfo = `${data.title || data.pageTitle}`;
    setHeaderContent(
      <div className="flex items-center gap-2">
        {/* Hide title on small screens */}
        <div className="hidden lg:block font-medium">{titleInfo}</div>
        <div className="hidden lg:block">
          <Timestamp time={data.pageDate} />
        </div>
        <LayoutToggle
          layoutMode={layoutConfig.layoutMode}
          directionMode={layoutConfig.directionMode}
          onLayoutChange={(mode) => {
            if (mode === "horizontal") {
              setLayoutConfig(
                (nv) => ({ ...nv, layoutMode: "horizontal" }) as LayoutConfig,
              );
            } else {
              setLayoutConfig(
                (nv) => ({ ...nv, layoutMode: "vertical" }) as LayoutConfig,
              );
            }
          }}
          onDirectionChange={(mode) => {
            if (mode === "rtl") {
              setLayoutConfig(
                (nv) => ({ ...nv, directionMode: "rtl" }) as LayoutConfig,
              );
            } else {
              setLayoutConfig(
                (nv) => ({ ...nv, directionMode: "ltr" }) as LayoutConfig,
              );
            }
          }}
        />
      </div>,
    );
  }, [data, layoutConfig, setLayoutConfig, setHeaderContent]);

  const parentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!parentRef.current) {
      return;
    }
    const node = parentRef.current;
    const toggleVisibility = () => {
      setIsVisible(node.scrollTop > availableHeight);
    };

    // 使用 passive: true 提升滚动性能
    node.addEventListener("scroll", toggleVisibility, { passive: true });
    return () => {
      node.removeEventListener("scroll", toggleVisibility);
    };
  }, [availableHeight]);

  const onEndReached = useCallback(() => {
    loadNext(4);
  }, [loadNext]);

  const virtualizer = useVirtualizer({
    count: data?.count || 1,
    getScrollElement: () => parentRef.current,
    estimateSize: () => availableHeight,
    gap: 4,
    horizontal: layoutConfig.layoutMode === "horizontal",
    isRtl: layoutConfig.directionMode === "rtl",
    overscan: 1,
    useFlushSync: false,
    enabled: true,
  });
  function scrollToTop() {
    virtualizer.scrollToIndex(0, { behavior: "smooth" });
  }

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
      <main
        ref={parentRef}
        className={cn(parentClz, "relative")}
        style={{
          height: availableHeight,
          overflowY: "auto",
          contain: "strict",
          overflowAnchor: "none",
        }}
      >
        {/* Show title on small screen at the top of content */}
        {isSmallScreen && (
          <div className="sticky top-0 bg-background border-b px-2 py-1 z-10">
            <div className="flex items-center justify-between">
              <span className="font-light text-sm">
                <span className="font-bold">Pages:</span> {data.count}
              </span>
              <span>
                <span className="font-bold">Date:</span>{" "}
                <Timestamp time={data.pageDate} />
              </span>
            </div>
            <div className="font-medium text-sm">{titleInfo}</div>
          </div>
        )}
        <div
          className={wrapperClz}
          style={{
            height: isSmallScreen
              ? virtualizer.getTotalSize() - 40
              : virtualizer.getTotalSize(),
            width:
              layoutConfig.layoutMode === "horizontal"
                ? virtualizer.getTotalSize()
                : "100%",
          }}
        >
          <div
            className="absolute top-0 left-0 w-full"
            style={{
              transform: `translateY(${virtualItems[0]?.start ?? 0}px)`,
            }}
          >
            {virtualItems.map((virtualRow) => {
              const edge = imageEdges[virtualRow.index];
              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className="flex items-center justify-center py-2 md:py-4"
                >
                  {edge?.node ? (
                    <AlbumImage
                      emptyHeight={availableHeight}
                      image={edge.node}
                      docPath={docPath}
                    />
                  ) : (
                    <div style={{ height: availableHeight }}>
                      {isLoadingNext || hasNext
                        ? "Loading more..."
                        : "Nothing more to load"}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>
      <Button
        size="icon-sm"
        onClick={scrollToTop}
        className={cn(
          "fixed bottom-12 right-6 z-50 rounded-full shadow-lg transition-all duration-300",
          isVisible
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-10 pointer-events-none",
        )}
        aria-label="back to top"
      >
        <ArrowUpToLine className="h-4 w-4" />
      </Button>
    </>
  );
}

export default AlbumBrowse;
