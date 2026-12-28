/* eslint-disable react-hooks/incompatible-library -- @tanstack/react-virtual is incompatible with the React Compiler lint pass */
import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql";
import type { AlbumBrowseRandomAlbumQuery as AlbumBrowseRandomAlbumQueryType } from "./__generated__/AlbumBrowseRandomAlbumQuery.graphql";
import type { AlbumBrowseFragment$data } from "./__generated__/AlbumBrowseFragment.graphql";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql";
import { generateDocPath, generatePicUrl } from "@/utils";
import { RelayEnvironment } from "@/relay/RelayEnvironment";
import AlbumImage from "./AlbumImage";
import { AlbumImageFragment } from "@/graphql/fragments";
import type { AlbumImageFragment$key } from "./__generated__/AlbumImageFragment.graphql";
import { useCallback, useEffect, useRef, useState, Suspense, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchQuery, useFragment } from "react-relay";
import {
  useVirtualizer,
  useWindowVirtualizer,
  type VirtualItem,
  type Virtualizer,
} from "@tanstack/react-virtual";
import { useLocalStorageState, useResponsive } from "ahooks";
import { parentClz, wrapperClz, HEADER_HEIGHT } from "@/constants";
import { Route } from "../routes/album/$id";
import { AlbumSkeleton } from "./SkeletonFallbacks";
import type { LayoutConfig } from "@/components/LayoutToggle";
import { Button, Skeleton } from "@animal-island/react";
import { ArrowUpToLine, ArrowDownToLine } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { AlbumHeader, AlbumHeaderContent } from "./AlbumHeader";
import { useScrollProgress } from "@/hooks/useScrollProgress";
import { useBidirectionalLoad } from "@/hooks/useBidirectionalLoad";
import { useScrollButtons } from "@/hooks/useScrollButtons";
import AlbumEditSidebar, { AlbumEditSidebarTrigger } from "./AlbumEditSidebar";
import Lightbox from "./Lightbox";
import ThumbnailStrip from "./ThumbnailStrip";
import { addHistory } from "@/stores/favoritesStore";

const AlbumBrowseQuery = graphql`
  query AlbumBrowseQuery($albumId: String!) {
    node(id: $albumId) {
      ...AlbumBrowseFragment @dangerously_unaliased_fixme
    }
  }
`;

const AlbumBrowseRandomAlbumQuery = graphql`
  query AlbumBrowseRandomAlbumQuery($excludeIds: [String!]) {
    randomAlbum(excludeIds: $excludeIds) {
      id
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
    series
    number
    issueCount
    volume
    summary
    notes
    year
    month
    day
    writer
    penciller
    inker
    colorist
    letterer
    coverArtist
    editor
    publisher
    imprint
    genre
    metadataTags
    web
    language
    format
    blackAndWhite
    characters
    teams
    locations
    scanInformation
    storyArc
    seriesGroup
    ageRating
    communityRating
    criticalRating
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

type ImageEdge = { node: AlbumImageFragment$key | null };

/** Resolve the local /resource URL of an image fragment via a child hook */
function LightboxPage({
  page,
  edges,
  docPath,
  totalCount,
  rtl,
  isLoadingNext,
  onLoadMore,
  onPageChange,
  onClose,
}: {
  page: number;
  edges: ReadonlyArray<ImageEdge>;
  docPath: string;
  totalCount: number;
  rtl: boolean;
  isLoadingNext: boolean;
  onLoadMore: () => void;
  onPageChange: (page: number) => void;
  onClose: () => void;
}) {
  const data = useFragment(AlbumImageFragment, edges[page]?.node ?? null);
  const src = (() => {
    if (!data) return "";
    const localPic = generatePicUrl({ url: data.url, seq: data.seq }, 1);
    return `/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`;
  })();

  const atLoadedEnd = page >= edges.length - 1 && page < totalCount - 1;

  return (
    <Lightbox
      src={src}
      alt={`Page ${page + 1}`}
      rtl={rtl}
      onClose={onClose}
      onNext={page < totalCount - 1 ? () => onPageChange(page + 1) : undefined}
      onPrev={page > 0 ? () => onPageChange(page - 1) : undefined}
      footer={
        <>
          {!data ? (
            <span className="text-white/70 text-sm bg-black/60 rounded-full px-3 py-1.5">
              Loading page {page + 1}…
            </span>
          ) : atLoadedEnd ? (
            <Button
              type="default"
              size="small"
              loading={isLoadingNext}
              disabled={isLoadingNext}
              onClick={onLoadMore}
            >
              {isLoadingNext ? "Loading…" : "Load next 10 pages"}
            </Button>
          ) : null}
          <div className="hidden" aria-hidden>
            {edges
              .slice(page + 1, page + 4)
              .map((edge, i) =>
                edge?.node ? (
                  <PreloadImage key={i} edge={edge} docPath={docPath} />
                ) : null,
              )}
          </div>
        </>
      }
    />
  );
}

/** Hidden <img> that warms the browser cache for upcoming lightbox pages */
function PreloadImage({ edge, docPath }: { edge: ImageEdge; docPath: string }) {
  const data = useFragment(AlbumImageFragment, edge.node ?? null);
  if (!data) return null;
  const localPic = generatePicUrl({ url: data.url, seq: data.seq }, 1);
  return (
    <img
      src={`/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`}
      alt=""
    />
  );
}

function AlbumBrowseVirtualized({
  data,
  hasNext,
  hasPrevious,
  loadNext,
  loadPrevious,
  isLoadingNext,
  isLoadingPrevious,
  isSmallScreen,
  layoutConfig,
  setLayoutConfig,
  availableHeight,
  albumId,
}: {
  data: AlbumBrowseFragment$data;
  hasNext: boolean;
  hasPrevious: boolean;
  loadNext: (count: number) => void;
  loadPrevious: (count: number) => void;
  isLoadingNext: boolean;
  isLoadingPrevious: boolean;
  isSmallScreen: boolean;
  layoutConfig: LayoutConfig;
  setLayoutConfig: (
    val: LayoutConfig | ((prev: LayoutConfig | undefined) => LayoutConfig),
  ) => void;
  availableHeight: number;
  albumId: string;
}) {
  const imageEdges = data.images.edges;
  const totalCount = data?.count ?? 0;
  const isHorizontal = layoutConfig.layoutMode === "horizontal";
  const doublePage =
    layoutConfig.layoutMode === "vertical" && layoutConfig.doublePage === true;

  const [lightboxPage, setLightboxPage] = useState<number | null>(null);
  const [showThumbs, setShowThumbs] = useState(false);
  const hScrollRef = useRef<HTMLDivElement>(null);

  const rowCount = doublePage ? Math.ceil(totalCount / 2) : totalCount;
  const isRtl = layoutConfig.directionMode === "rtl";

  // Vertical (webtoon) reading scrolls the window; horizontal reading
  // (American comics LTR / Japanese manga RTL) scrolls a dedicated element.
  const verticalVirtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => availableHeight,
    gap: 4,
    overscan: 3,
    useFlushSync: false,
    enabled: !isHorizontal,
    scrollMargin: HEADER_HEIGHT,
  });
  const horizontalVirtualizer = useVirtualizer({
    count: rowCount,
    estimateSize: () => 900,
    gap: 4,
    horizontal: true,
    isRtl,
    overscan: 3,
    useFlushSync: false,
    enabled: isHorizontal,
    getScrollElement: () => hScrollRef.current,
  });
  const virtualizer = (
    isHorizontal ? horizontalVirtualizer : verticalVirtualizer
  ) as unknown as Virtualizer<HTMLElement, Element>;

  const virtualItems = virtualizer.getVirtualItems();
  const currentRow = virtualizer.range?.startIndex ?? 0;
  const currentPage = doublePage ? currentRow * 2 : currentRow;

  // In horizontal reading, map the mouse wheel (vertical deltas) to
  // horizontal scrolling so the wheel moves along the reading direction.
  // Touch devices don't emit wheel events, so native touch scrolling is
  // unaffected. Native listener: React's synthetic wheel event is passive
  // and cannot preventDefault.
  useEffect(() => {
    if (!isHorizontal) return;
    const el = hScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      // Forward (next page) is increasing scrollLeft in LTR and decreasing
      // in RTL; wheel-down scrolls forward in both.
      el.scrollLeft += (isRtl ? -1 : 1) * e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isHorizontal, isRtl, virtualizer]);

  const docPath = generateDocPath({ url: data.url })!;

  // Preload the next two pages eagerly
  const preloadFrom = currentPage + 1;
  const preloadTo = currentPage + 2;

  const {
    savedProgress,
    isLoadingProgress,
    hasRestoredScroll,
    setHasRestoredScroll,
    isRestoringRef,
  } = useScrollProgress(
    albumId,
    virtualizer,
    data?.images.pageInfo.startCursor,
  );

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

    const needed = doublePage ? savedProgress.index * 2 + 1 : savedProgress.index;
    if (imageEdges.length <= needed && hasNext && !isLoadingNext) {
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
    doublePage,
  ]);

  useEffect(() => {
    if (
      !isLoadingProgress &&
      savedProgress &&
      savedProgress.index > 0 &&
      !hasRestoredScroll &&
      imageEdges.length >
        (doublePage ? savedProgress.index * 2 : savedProgress.index)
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
    doublePage,
  ]);

  useEffect(() => {
    if (isLoadingProgress) return;
    if (!savedProgress || savedProgress.index === 0) {
      virtualizer.scrollToIndex(0, { behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [albumId, savedProgress, isLoadingProgress, virtualizer]);

  useBidirectionalLoad(
    virtualItems,
    imageEdges.length,
    hasNext,
    hasPrevious,
    isLoadingNext,
    isLoadingPrevious,
    loadNext,
    loadPrevious,
    isRestoringRef,
  );

  const { showUp, showDown } = useScrollButtons(availableHeight, totalCount);

  // Record a local history entry when the album is opened
  useEffect(() => {
    addHistory(albumId, data.title ?? data.pageTitle ?? "").catch((e) =>
      console.error("Failed to record history:", e),
    );
  }, [albumId, data.title, data.pageTitle]);

  const aimTimersRef = useRef<number[]>([]);
  const scrollToPage = useCallback(
    (page: number) => {
      const clamped = Math.min(Math.max(page, 0), Math.max(totalCount - 1, 0));
      const row = doublePage ? Math.floor(clamped / 2) : clamped;
      aimTimersRef.current.forEach((t) => clearTimeout(t));
      virtualizer.scrollToIndex(row, { align: "start" });
      // Row sizes are measured on demand; re-aim after measurement settles so
      // long jumps (End, thumbnail strip) converge on the intended row.
      aimTimersRef.current = [
        window.setTimeout(() => virtualizer.scrollToIndex(row, { align: "start" }), 150),
        window.setTimeout(() => virtualizer.scrollToIndex(row, { align: "start" }), 400),
        window.setTimeout(() => virtualizer.scrollToIndex(row, { align: "start" }), 800),
        window.setTimeout(() => virtualizer.scrollToIndex(row, { align: "start" }), 1400),
      ];
    },
    [doublePage, totalCount, virtualizer],
  );

  // Keyboard navigation: arrows jump a page (a spread in double-page mode),
  // Home/End jump to the extremes. In RTL reading (Japanese manga) the arrows
  // swap so "forward" is always the reading direction. Skipped while the
  // lightbox is open (it has its own handlers) or typing into a form control.
  useEffect(() => {
    if (lightboxPage !== null) return;
    const forwardKey = isRtl ? "ArrowLeft" : "ArrowRight";
    const backKey = isRtl ? "ArrowRight" : "ArrowLeft";
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === forwardKey) {
        e.preventDefault();
        scrollToPage(currentPage + 1);
      } else if (e.key === backKey) {
        e.preventDefault();
        scrollToPage(currentPage - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        scrollToPage(0);
      } else if (e.key === "End") {
        e.preventDefault();
        scrollToPage(totalCount - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentPage, totalCount, scrollToPage, lightboxPage, isRtl]);

  // "Another one" (r): jump straight to a different random album, skipping
  // typed input and the lightbox. Reuses the header query with the current
  // album excluded so the dice never lands back on the same book.
  const navigate = useNavigate();
  useEffect(() => {
    if (lightboxPage !== null) return;
    const onKey = async (e: KeyboardEvent) => {
      if (e.key !== "r" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      try {
        const result = await fetchQuery<AlbumBrowseRandomAlbumQueryType>(
          RelayEnvironment,
          AlbumBrowseRandomAlbumQuery,
          { excludeIds: [albumId] },
        ).toPromise();
        const nextId = result?.randomAlbum?.id;
        if (nextId && nextId !== albumId) {
          await navigate({ to: "/album/$id", params: { id: nextId } });
        }
      } catch (error) {
        console.error("Failed to fetch another random album:", error);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [albumId, lightboxPage, navigate]);

  function scrollToTop() {
    virtualizer.scrollToIndex(0, { behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function scrollToBottom() {
    virtualizer.scrollToIndex(rowCount - 1, { behavior: "smooth" });
  }

  function renderRowContent(
    virtualRow: VirtualItem,
    horizontal: boolean,
  ): ReactNode {
    const rowPages = doublePage
      ? [virtualRow.index * 2, virtualRow.index * 2 + 1].filter(
          (p) => p < totalCount,
        )
      : [virtualRow.index];
    const rowEdges = rowPages.map((p) => imageEdges[p]);
    const rowLoaded = rowEdges.every(
      (edge, i) =>
        edge?.node ||
        rowPages[i] >= imageEdges.length ||
        rowPages[i] >= totalCount,
    );
    const isLoading = !rowLoaded && isLoadingNext && !hasPrevious;
    const pageLabel = doublePage
      ? rowPages.length === 2
        ? `${rowPages[0] + 1}-${rowPages[1] + 1}/${totalCount}`
        : `${rowPages[0] + 1}/${totalCount}`
      : `${virtualRow.index + 1}/${totalCount}`;

    return (
      <>
        {rowLoaded ? (
          rowPages.map((page, i) => {
            const edge = rowEdges[i];
            const node = edge?.node;
            if (!node) return null;
            return (
              <div
                key={page}
                className={cn(
                  "relative",
                  horizontal ? "flex h-full items-center justify-center" : "w-full",
                  doublePage && "w-1/2",
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-center",
                    horizontal && "h-full",
                  )}
                >
                  <AlbumImage
                    emptyHeight={availableHeight}
                    image={node}
                    docPath={docPath}
                    priority={page >= preloadFrom && page <= preloadTo}
                    onClick={() => setLightboxPage(page)}
                  />
                </div>
              </div>
            );
          })
        ) : isLoading ? (
          <div className="w-full flex items-center justify-center p-2 md:p-4">
            <Skeleton
              loading
              variant="rect"
              widthValue="100%"
              heightValue={availableHeight - 32}
            />
          </div>
        ) : (
          <div style={{ height: availableHeight }}>
            {virtualRow.index >= rowCount - 1 && !hasNext
              ? "End of album"
              : hasNext
                ? "Loading more..."
                : "Start of album"}
          </div>
        )}
        {doublePage && !horizontal && rowLoaded && (
          <span className="absolute bottom-2 right-2 text-xs text-muted-foreground/60 tabular-nums pointer-events-none select-none">
            {pageLabel}
          </span>
        )}
      </>
    );
  }

  // Jump buttons only make sense for vertical (window) scrolling
  const scrollToTopButton = isHorizontal ? null : (
    <Button
      type="primary"
      size="large"
      onClick={scrollToTop}
      className={cn(
        "fixed right-6 z-50 rounded-full shadow-lg transition-all duration-300",
        showThumbs ? "bottom-[10.5rem]" : "bottom-[8.5rem]",
        showUp
          ? "opacity-100 translate-x-0"
          : "opacity-0 translate-x-4 pointer-events-none",
      )}
      aria-label="back to top"
      icon={<ArrowUpToLine />}
    />
  );
  const scrollToBottomButton = isHorizontal ? null : (
    <Button
      type="primary"
      size="large"
      onClick={scrollToBottom}
      className={cn(
        "fixed right-6 z-50 rounded-full shadow-lg transition-all duration-300",
        showThumbs ? "bottom-24" : "bottom-10",
        showDown
          ? "opacity-100 translate-x-0"
          : "opacity-0 translate-x-4 pointer-events-none",
      )}
      aria-label="scroll to bottom"
      icon={<ArrowDownToLine />}
    />
  );

  return (
    <>
      <AlbumHeader
        count={data.count}
        albumId={data.id}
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
        onDoublePageChange={(enabled) =>
          setLayoutConfig((nv) => ({ ...nv!, doublePage: enabled }))
        }
        showThumbs={showThumbs}
        onToggleThumbs={() => setShowThumbs((prev) => !prev)}
      />
      <main
        className={cn(
          isHorizontal ? "mt-12 flex flex-col overflow-hidden bg-background text-foreground" : cn(parentClz, "relative", "overflow-visible"),
          "relative",
        )}
        style={
          isHorizontal
            ? { height: `calc(100vh - ${HEADER_HEIGHT}px)` }
            : { minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }
        }
      >
        {isSmallScreen && (
          <AlbumHeaderContent
            title={data.title}
            pageTitle={data.pageTitle}
            pageDate={data.pageDate}
            count={data.count}
          />
        )}
        {isHorizontal ? (
          // Horizontal reading (American comics LTR / Japanese manga RTL):
          // a dedicated horizontal scroll element; pages are absolutely
          // positioned along the scroll axis and measured dynamically.
          <div
            ref={hScrollRef}
            dir={isRtl ? "rtl" : "ltr"}
            className="relative flex-1 min-h-0 overflow-x-auto overflow-y-hidden"
            style={showThumbs ? { marginBottom: "4.75rem" } : undefined}
          >
            <div
              className="relative h-full"
              style={{ width: virtualizer.getTotalSize() }}
            >
              {virtualItems.map((virtualRow) => (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className="absolute top-0 flex h-full items-center justify-center px-2"
                  style={
                    isRtl
                      ? { right: `${virtualRow.start}px` }
                      : { left: `${virtualRow.start}px` }
                  }
                >
                  {renderRowContent(virtualRow, true)}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div
            className={wrapperClz}
            style={{
              height: isSmallScreen
                ? virtualizer.getTotalSize() - 40
                : virtualizer.getTotalSize(),
            }}
          >
            <div
              className="absolute top-0 left-0 w-full"
              style={{
                transform: `translateY(${virtualItems[0]?.start ?? 0}px)`,
              }}
            >
              {virtualItems.map((virtualRow) => (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className={cn(
                    "relative flex items-center justify-center py-2 md:py-4",
                    doublePage && "gap-2 md:gap-4",
                  )}
                >
                  {renderRowContent(virtualRow, false)}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {scrollToTopButton}
      {scrollToBottomButton}

      {showThumbs && (
        <ThumbnailStrip
          edges={imageEdges}
          docPath={docPath}
          currentIndex={currentPage}
          onSelect={scrollToPage}
        />
      )}

      {lightboxPage !== null && (
        <LightboxPage
          key={lightboxPage}
          page={lightboxPage}
          edges={imageEdges}
          docPath={docPath}
          totalCount={totalCount}
          rtl={isRtl}
          isLoadingNext={isLoadingNext}
          onLoadMore={() => {
            if (hasNext && !isLoadingNext) loadNext(10);
          }}
          onPageChange={(page) => {
            setLightboxPage(page);
            // Advancing past the loaded window fetches the next batch so
            // keyboard navigation can run ahead of loaded pages
            if (page >= imageEdges.length && hasNext && !isLoadingNext) {
              loadNext(10);
            }
          }}
          onClose={() => setLightboxPage(null)}
        />
      )}

      <AlbumEditSidebar
        album={{
          id: data.id,
          title: data.title ?? null,
          pageTitle: data.pageTitle ?? null,
          pageDate: data.pageDate ?? null,
          url: data.url,
          count: data.count,
          tags: data.tags.map((t) => ({ id: t.id, name: t.name })),
          metadata: {
            title: data.title ?? null,
            series: data.series ?? null,
            number: data.number ?? null,
            issueCount: data.issueCount ?? null,
            volume: data.volume ?? null,
            summary: data.summary ?? null,
            notes: data.notes ?? null,
            year: data.year ?? null,
            month: data.month ?? null,
            day: data.day ?? null,
            writer: data.writer ?? null,
            penciller: data.penciller ?? null,
            inker: data.inker ?? null,
            colorist: data.colorist ?? null,
            letterer: data.letterer ?? null,
            coverArtist: data.coverArtist ?? null,
            editor: data.editor ?? null,
            publisher: data.publisher ?? null,
            imprint: data.imprint ?? null,
            genre: data.genre ?? null,
            metadataTags: data.metadataTags ?? null,
            web: data.web ?? null,
            language: data.language ?? null,
            format: data.format ?? null,
            blackAndWhite: data.blackAndWhite ?? null,
            characters: data.characters ?? null,
            teams: data.teams ?? null,
            locations: data.locations ?? null,
            scanInformation: data.scanInformation ?? null,
            storyArc: data.storyArc ?? null,
            seriesGroup: data.seriesGroup ?? null,
            ageRating: data.ageRating ?? null,
            communityRating: data.communityRating ?? null,
            criticalRating: data.criticalRating ?? null,
          },
        }}
      >
        <AlbumEditSidebarTrigger />
      </AlbumEditSidebar>
    </>
  );
}

function AlbumBrowse(props: Props) {
  const responsive = useResponsive();

  const isSmallScreen = !responsive.lg;
  const availableHeight = window.innerHeight - HEADER_HEIGHT;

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

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <p>No album data available</p>
      </div>
    );
  }

  return (
    <AlbumBrowseVirtualized
      data={data}
      hasNext={hasNext}
      hasPrevious={hasPrevious}
      loadNext={loadNext}
      loadPrevious={loadPrevious}
      isLoadingNext={isLoadingNext}
      isLoadingPrevious={isLoadingPrevious}
      isSmallScreen={isSmallScreen}
      layoutConfig={
        layoutConfig ?? { layoutMode: "vertical", directionMode: "ltr" }
      }
      setLayoutConfig={setLayoutConfig}
      availableHeight={availableHeight}
      albumId={props.id}
    />
  );
}

/** Route entry for `/album/$id`: reader with suspense skeleton */
export function AlbumBrowsePage() {
  const { id } = Route.useParams();
  return (
    <Suspense fallback={<AlbumSkeleton />}>
      <AlbumBrowse id={id} />
    </Suspense>
  );
}

export default AlbumBrowsePage;
