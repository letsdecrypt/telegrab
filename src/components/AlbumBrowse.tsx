import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql";
import { generateDocPath } from "@/utils";
import AlbumImage from "./AlbumImage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLocalStorageState, useResponsive } from "ahooks";
import { parentClz, wrapperClz, HEADER_HEIGHT } from "@/constants";
import { debounce } from "es-toolkit";
import type { LayoutConfig } from "@/components/LayoutToggle";
import useWindowHeight from "@/hooks/useWindowHeight";
import { Button } from "@/components/ui/button";
import { ArrowUpToLine, ArrowDownToLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { AlbumHeader, AlbumHeaderContent } from "./AlbumHeader";
import {
  getProgress,
  saveProgress,
  cleanOldProgress,
  type AlbumProgress,
} from "@/stores/progressStore";
import { Skeleton } from "@/components/ui/skeleton";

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

  // State for progress restoration
  const [savedProgress, setSavedProgress] = useState<AlbumProgress | null>(
    null,
  );
  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [hasRestoredScroll, setHasRestoredScroll] = useState(false);
  const isRestoringRef = useRef(false);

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
  const [isUpVisible, setIsVisible] = useState(false);
  const [isDownVisible, setIsDownVisible] = useState(true);

  // Check if screen is small
  const isSmallScreen = !responsive.lg;

  // Calculate available height for images
  const availableHeight = windowHeight - HEADER_HEIGHT;

  // Load saved progress on mount
  useEffect(() => {
    async function loadSavedProgress() {
      try {
        const progress = await getProgress(props.id);
        if (progress) {
          setSavedProgress(progress);
        }
      } catch (error) {
        console.error("Failed to load progress:", error);
      } finally {
        setIsLoadingProgress(false);
      }
    }
    loadSavedProgress();
  }, [props.id]);

  // Periodically clean old progress (once per session)
  useEffect(() => {
    cleanOldProgress(1000).catch(console.error);
  }, []);

  const virtualizer = useVirtualizer({
    count: totalCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => availableHeight,
    gap: 4,
    horizontal: layoutConfig.layoutMode === "horizontal",
    isRtl: layoutConfig.directionMode === "rtl",
    overscan: 3,
    useFlushSync: false,
    enabled: true,
  });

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

    // If we have saved progress and need to load more data to reach it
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
      // Reset the restoring flag
      isRestoringRef.current = false;
      // Scroll to the saved position
      virtualizer.scrollToIndex(savedProgress.index, { align: "start" });
      setHasRestoredScroll(true);
    }
  }, [
    isLoadingProgress,
    savedProgress,
    hasRestoredScroll,
    imageEdges.length,
    virtualizer,
  ]);

  // Scroll to top when album id changes (only if no saved progress)
  useEffect(() => {
    if (isLoadingProgress) return;
    if (!savedProgress || savedProgress.index === 0) {
      virtualizer.scrollToIndex(0, { behavior: "smooth" });
      parentRef.current?.scrollTo(0, 0);
    }
  }, [props.id, savedProgress, isLoadingProgress, virtualizer]);

  // Reset state when album changes
  useEffect(() => {
    setHasRestoredScroll(false);
    setSavedProgress(null);
    setIsLoadingProgress(true);
    isRestoringRef.current = false;
  }, [props.id]);

  useEffect(() => {
    if (!parentRef.current) {
      return;
    }
    const node = parentRef.current;
    const toggleVisibility = () => {
      setIsVisible(node.scrollTop > availableHeight);
      const atBottom =
        node.scrollHeight - node.scrollTop - node.clientHeight < 50;
      setIsDownVisible(!atBottom);
    };

    node.addEventListener("scroll", toggleVisibility, { passive: true });
    return () => {
      node.removeEventListener("scroll", toggleVisibility);
    };
  }, [availableHeight]);

  // Debounced progress saving
  const saveProgressDebounced = useMemo(
    () =>
      debounce((index: number, cursor: string) => {
        saveProgress({
          albumId: props.id,
          index,
          cursor,
          updatedAt: Date.now(),
        }).catch(console.error);
      }, 500),
    [props.id],
  );

  // Save progress on scroll
  useEffect(() => {
    if (isLoadingProgress) return;

    const handleScroll = () => {
      const virtualItems = virtualizer.getVirtualItems();
      const firstVisible = virtualItems[0];
      if (firstVisible) {
        const cursor = data?.images.pageInfo.startCursor;
        if (cursor) {
          saveProgressDebounced(firstVisible.index, cursor);
        }
      }
    };

    const parent = parentRef.current;
    parent?.addEventListener("scroll", handleScroll, { passive: true });
    return () => parent?.removeEventListener("scroll", handleScroll);
  }, [
    isLoadingProgress,
    virtualizer,
    data?.images.pageInfo.startCursor,
    saveProgressDebounced,
  ]);

  // Bi-directional loading
  const onEndReached = useCallback(() => {
    if (hasNext && !isLoadingNext && !isRestoringRef.current) {
      loadNext(10);
    }
  }, [hasNext, isLoadingNext, loadNext]);

  const onStartReached = useCallback(() => {
    if (hasPrevious && !isLoadingPrevious) {
      loadPrevious(10);
    }
  }, [hasPrevious, isLoadingPrevious, loadPrevious]);

  const virtualItems = virtualizer.getVirtualItems();

  useEffect(() => {
    if (imageEdges.length === 0 || isRestoringRef.current) return;

    const firstItem = virtualItems[0];
    const lastItem = virtualItems[virtualItems.length - 1];

    if (!firstItem || !lastItem) return;

    // Load more at the end
    if (lastItem.index >= imageEdges.length - 2) {
      onEndReached();
    }

    // Load more at the beginning
    if (firstItem.index <= 2) {
      onStartReached();
    }
  }, [virtualItems, imageEdges.length, onEndReached, onStartReached]);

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
    return <div>Empty Content</div>;
  }
  const docPath = generateDocPath({ url: data.url })!;

  return (
    <>
      {/* Header for large screen - rendered via Portal to HeaderContext */}
      <AlbumHeader
        title={data.title}
        pageTitle={data.pageTitle}
        pageDate={data.pageDate}
        layoutConfig={layoutConfig}
        onLayoutChange={(mode) =>
          setLayoutConfig((nv) => ({ ...nv, layoutMode: mode }) as LayoutConfig)
        }
        onDirectionChange={(mode) =>
          setLayoutConfig(
            (nv) => ({ ...nv, directionMode: mode }) as LayoutConfig,
          )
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
            className="absolute top-0 left-0 w-full"
            style={{
              transform: `translateY(${virtualItems[0]?.start ?? 0}px)`,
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
                      <AlbumImage
                        emptyHeight={availableHeight}
                        image={edge.node}
                        docPath={docPath}
                      />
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
          isUpVisible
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
          isDownVisible && totalCount > 5
            ? "opacity-100 translate-x-0"
            : "opacity-0 translate-x-4 pointer-events-none",
        )}
        aria-label="scroll to bottom"
      >
        <ArrowDownToLine className="h-4 w-4" />
      </Button>
    </>
  );
}

export default AlbumBrowse;
