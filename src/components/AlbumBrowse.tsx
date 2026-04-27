import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql";
import { generateDocPath } from "@/utils";
import AlbumImage from "./AlbumImage";
import { useEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLocalStorageState, useResponsive } from "ahooks";
import { parentClz, wrapperClz, HEADER_HEIGHT } from "@/constants";
import type { LayoutConfig } from "@/components/LayoutToggle";
import useWindowHeight from "@/hooks/useWindowHeight";
import { Button } from "@/components/ui/button";
import { ArrowUpToLine, ArrowDownToLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { AlbumHeader, AlbumHeaderContent } from "./AlbumHeader";
import { useScrollProgress } from "@/hooks/useScrollProgress";
import { useBidirectionalLoad } from "@/hooks/useBidirectionalLoad";
import { useScrollButtons } from "@/hooks/useScrollButtons";
import { Skeleton } from "@/components/ui/skeleton";
import AlbumEditSidebar, { AlbumEditSidebarTrigger } from "./AlbumEditSidebar";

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
    first: { type: "Int" }
    last: { type: "Int" }
  )
  @refetchable(queryName: "AlbumImagesRefetchQuery") {
    pageTitle
    pageDate
    title
    url
    count
    tags {
      id
      name
    }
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
  const parentRef = useRef<HTMLDivElement>(null);

  // Check if screen is small
  const isSmallScreen = !responsive.lg;
  const availableHeight = windowHeight - HEADER_HEIGHT;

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
  const isHorizontal = layoutConfig.layoutMode === "horizontal";

  // Query data
  const queryData = useLazyLoadQuery<AlbumBrowseQueryType>(AlbumBrowseQuery, {
    albumId: props.id,
  });

  const {
    data,
    hasNext,
    hasPrevious,
    loadNext,
    loadPrevious,
    isLoadingNext,
    isLoadingPrevious,
  } = usePaginationFragment<AlbumImagesRefetchQuery, AlbumBrowseFragment$key>(
    AlbumBrowseFragment,
    queryData.node,
  );

  const imageEdges = data!.images.edges;
  const totalCount = data?.count ?? 0;

  const virtualizer = useVirtualizer({
    count: totalCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => availableHeight,
    gap: 4,
    horizontal: isHorizontal,
    isRtl: layoutConfig.directionMode === "rtl",
    overscan: 3,
    useFlushSync: false,
    enabled: true,
  });

  const virtualItems = virtualizer.getVirtualItems();

  // Scroll progress restoration
  const {
    savedProgress,
    isLoadingProgress,
    hasRestoredScroll,
    setHasRestoredScroll,
    isRestoringRef,
  } = useScrollProgress(
    props.id,
    virtualizer,
    data?.images.pageInfo.startCursor,
  );

  // Load data until we reach the saved position
  useEffect(() => {
    if (
      isLoadingProgress ||
      !savedProgress ||
      savedProgress.index === 0 ||
      hasRestoredScroll ||
      isRestoringRef.current
    ) {
      return;
    }

    if (imageEdges.length <= savedProgress.index && hasNext && !isLoadingNext) {
      isRestoringRef.current = true;
      loadNext(20);
    }
  }, [
    isLoadingProgress,
    savedProgress,
    hasRestoredScroll,
    imageEdges.length,
    hasNext,
    isLoadingNext,
    loadNext,
    isRestoringRef,
  ]);

  // Restore scroll position after data is loaded
  useEffect(() => {
    if (
      !isLoadingProgress &&
      savedProgress &&
      savedProgress.index > 0 &&
      !hasRestoredScroll &&
      imageEdges.length > savedProgress.index
    ) {
      isRestoringRef.current = false;
      virtualizer.scrollToIndex(savedProgress.index, { align: "start" });
      setHasRestoredScroll(true);
    }
  }, [
    isLoadingProgress,
    savedProgress,
    hasRestoredScroll,
    imageEdges.length,
    virtualizer,
    isRestoringRef,
    setHasRestoredScroll,
  ]);

  // Scroll to top when album id changes (only if no saved progress)
  useEffect(() => {
    if (isLoadingProgress) return;
    if (!savedProgress || savedProgress.index === 0) {
      virtualizer.scrollToIndex(0, { behavior: "smooth" });
      parentRef.current?.scrollTo(0, 0);
    }
  }, [props.id, savedProgress, isLoadingProgress, virtualizer]);

  // Bidirectional loading
  useBidirectionalLoad(
    virtualItems,
    imageEdges.length,
    hasNext,
    hasPrevious,
    isLoadingNext,
    isLoadingPrevious,
    loadNext,
    loadPrevious,
    isRestoringRef.current,
  );

  // Scroll buttons visibility
  const { showUp, showDown } = useScrollButtons(
    parentRef.current,
    availableHeight,
    totalCount,
  );

  // Scroll to top function
  function scrollToTop() {
    virtualizer.scrollToIndex(0, { behavior: "smooth" });
    parentRef.current?.scrollTo(0, 0);
  }

  // Scroll to bottom function
  function scrollToBottom() {
    virtualizer.scrollToIndex(totalCount - 1, { behavior: "smooth" });
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <p>No album data available</p>
      </div>
    );
  }
  const docPath = generateDocPath({ url: data.url })!;

  return (
    <>
      {/* Header for large screen - rendered via Portal to HeaderContext */}
      <AlbumHeader
        count={data.count}
        title={data.title}
        pageTitle={data.pageTitle}
        pageDate={data.pageDate}
        layoutConfig={layoutConfig}
        onLayoutChange={(mode) =>
          setLayoutConfig((nv) => ({ ...nv!, layoutMode: mode }))
        }
        onDirectionChange={(mode) =>
          setLayoutConfig((nv) => ({ ...nv!, directionMode: mode }))
        }
      />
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
          <AlbumHeaderContent
            title={data.title}
            pageTitle={data.pageTitle}
            pageDate={data.pageDate}
            count={data.count}
          />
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
            className={
              isHorizontal
                ? "absolute top-0 left-0 h-full"
                : "absolute top-0 left-0 w-full"
            }
            style={{
              transform: isHorizontal
                ? `translateX(${virtualItems[0]?.start ?? 0}px)`
                : `translateY(${virtualItems[0]?.start ?? 0}px)`,
            }}
          >
            {virtualItems.map((virtualRow) => {
              const edge = imageEdges[virtualRow.index];
              const isLoading =
                virtualRow.index >= imageEdges.length && isLoadingNext;

              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className="flex items-center justify-center py-2 md:py-4"
                >
                  {edge?.node ? (
                    <div className="relative w-full">
                      <div className="w-full flex items-center justify-center">
                        <AlbumImage
                          emptyHeight={availableHeight}
                          image={edge.node}
                          docPath={docPath}
                        />
                      </div>
                      <span className="absolute bottom-2 right-2 text-xs text-muted-foreground/60 tabular-nums pointer-events-none select-none">
                        {virtualRow.index + 1}/{totalCount}
                      </span>
                    </div>
                  ) : isLoading ? (
                    <div className="w-full flex items-center justify-center p-2 md:p-4">
                      <Skeleton
                        className="w-full"
                        style={{ height: availableHeight - 32 }}
                      />
                    </div>
                  ) : (
                    <div style={{ height: availableHeight }}>
                      {virtualRow.index >= imageEdges.length
                        ? hasNext
                          ? "Loading more..."
                          : "End of album"
                        : hasPrevious
                          ? "Loading previous..."
                          : "Start of album"}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Floating action buttons - positioned above and below Activity button */}
      <Button
        size="icon"
        onClick={scrollToTop}
        className={cn(
          "fixed right-6 z-50 rounded-full shadow-lg transition-all duration-300 bottom-[8.5rem]",
          showUp
            ? "opacity-100 translate-x-0"
            : "opacity-0 translate-x-4 pointer-events-none",
        )}
        aria-label="back to top"
      >
        <ArrowUpToLine className="h-4 w-4" />
      </Button>
      <Button
        size="icon"
        onClick={scrollToBottom}
        className={cn(
          "fixed right-6 z-50 rounded-full shadow-lg transition-all duration-300 bottom-10",
          showDown
            ? "opacity-100 translate-x-0"
            : "opacity-0 translate-x-4 pointer-events-none",
        )}
        aria-label="scroll to bottom"
      >
        <ArrowDownToLine className="h-4 w-4" />
      </Button>

      <AlbumEditSidebar
        album={{
          id: data.id,
          title: data.title ?? null,
          pageTitle: data.pageTitle ?? null,
          pageDate: data.pageDate ?? null,
          url: data.url,
          count: data.count,
          tags: data.tags.map((t) => ({ id: t.id, name: t.name })),
        }}
      >
        <AlbumEditSidebarTrigger />
      </AlbumEditSidebar>
    </>
  );
}

export default AlbumBrowse;
