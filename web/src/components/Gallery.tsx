import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment, useFragment } from "react-relay";
import type { ReactNode } from "react";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql";
import type { AlbumFragment$key } from "./__generated__/AlbumFragment.graphql";
import Album from "./Album";
import { AlbumFragment } from "@/graphql/fragments";
import AlbumImage from "./AlbumImage";
import Timestamp from "./Timestamp";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useState } from "react";
import { useSsrSafeResponsive } from "@/hooks/useSsrSafeResponsive";
import { useClientOnly } from "@/hooks/useClientOnly";
import { HEADER_HEIGHT, parentClz } from "../constants";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowDownWideNarrow,
  Funnel,
  LayoutGrid,
  List,
  SquareCheck,
  Rows3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalStorageState } from "ahooks";
import AddAlbumButton from "./AddAlbumButton";
import { useHeader } from "../contexts/HeaderContext";
import {
  getColumns,
  generateDocPath,
  GALLERY_ROW_HEIGHT,
  GALLERY_COMPACT_ROW_HEIGHT,
  GALLERY_LIST_ROW_HEIGHT,
  GALLERY_PAGE_SIZE,
  type GalleryDensity,
} from "@/utils";
import { GalleryBulkActions } from "./GalleryBulkActions";
import { GalleryFilterPanel } from "./GalleryFilterPanel";
import {
  EMPTY_GALLERY_FILTERS,
  hasActiveFilters,
  type GalleryFilters,
} from "./galleryFilters";

export type GallerySort = "newest" | "oldest" | "title";

const GalleryQuery = graphql`
  query GalleryQuery(
    $order: SortOrder
    $sortBy: AlbumSortBy
    $status: Int
    $tagIds: [ID!]
    $dateFrom: DateTime
    $dateTo: DateTime
    $minCount: Int
    $maxCount: Int
  ) {
    ...GalleryAlbumsFragment
      @arguments(
        order: $order
        sortBy: $sortBy
        status: $status
        tagIds: $tagIds
        dateFrom: $dateFrom
        dateTo: $dateTo
        minCount: $minCount
        maxCount: $maxCount
      )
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
    sortBy: { type: "AlbumSortBy" }
    status: { type: "Int" }
    tagIds: { type: "[ID!]" }
    dateFrom: { type: "DateTime" }
    dateTo: { type: "DateTime" }
    minCount: { type: "Int" }
    maxCount: { type: "Int" }
  )
  @refetchable(queryName: "GalleryAlbumsRefetchQuery") {
    albums(
      after: $after
      before: $before
      first: $first
      last: $last
      order: $order
      sortBy: $sortBy
      status: $status
      tagIds: $tagIds
      dateFrom: $dateFrom
      dateTo: $dateTo
      minCount: $minCount
      maxCount: $maxCount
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

type GalleryQueryVariables = GalleryQueryType["variables"];

function buildQueryVariables(
  sort: GallerySort,
  filters: GalleryFilters,
): GalleryQueryVariables {
  const vars: GalleryQueryVariables = {};
  if (sort === "newest") {
    vars.order = "DESC";
  } else if (sort === "oldest") {
    vars.order = "ASC";
  } else {
    vars.sortBy = "TITLE";
    vars.order = "ASC";
  }
  if (filters.status !== null) vars.status = filters.status;
  if (filters.tagIds.length > 0) vars.tagIds = filters.tagIds;
  if (filters.dateFrom) {
    vars.dateFrom = new Date(filters.dateFrom + "T00:00:00Z").toISOString();
  }
  if (filters.dateTo) {
    vars.dateTo = new Date(filters.dateTo + "T23:59:59Z").toISOString();
  }
  if (filters.minCount !== null) vars.minCount = filters.minCount;
  if (filters.maxCount !== null) vars.maxCount = filters.maxCount;
  return vars;
}

type GalleryItem = { node: (AlbumFragment$key & { id: string }) | null };

function AlbumListRow({ item }: { item: GalleryItem }) {
  const node = item.node;
  if (!node) return <div className="h-full" />;
  return (
    <Link
      to="/album/$id"
      params={{ id: node.id }}
      className="flex items-center gap-3 h-full px-2 rounded-lg hover:bg-muted/50 transition-colors"
    >
      <AlbumThumb item={node} />
      <AlbumListMeta item={node} />
    </Link>
  );
}

function AlbumThumb({ item }: { item: AlbumFragment$key & { id: string } }) {
  const data = useFragment(AlbumFragment, item);
  const docPath = generateDocPath({ url: data.url })!;
  return (
    <div className="h-20 w-16 shrink-0 overflow-hidden rounded bg-muted flex items-center justify-center">
      {data.status === 0 ? (
        <span className="text-[10px] text-muted-foreground">pending</span>
      ) : (
        <AlbumImage
          image={data.images.nodes[0]}
          docPath={docPath}
          emptyHeight={80}
        />
      )}
    </div>
  );
}

function AlbumListMeta({
  item,
}: {
  item: AlbumFragment$key & { id: string };
}) {
  const data = useFragment(AlbumFragment, item);
  return (
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium line-clamp-1">
        {data.title || data.pageTitle || data.url}
      </p>
      <p className="text-xs text-muted-foreground flex items-center gap-2">
        <span>{data.count} p</span>
        <Timestamp time={data.pageDate} />
      </p>
    </div>
  );
}

function GalleryVirtualizedContent({
  albumEdges,
  hasNext,
  loadNext,
  isLoadingNext,
  responsive,
  density,
  selectionMode,
  selectedIds,
  onToggleSelect,
}: {
  albumEdges: ReadonlyArray<GalleryItem>;
  hasNext: boolean;
  loadNext: (count: number) => void;
  isLoadingNext: boolean;
  responsive: Record<string, boolean>;
  density: GalleryDensity;
  selectionMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
}) {
  const isList = density === "list";
  const columns = isList ? 1 : getColumns(responsive, density);
  const rowHeight = isList
    ? GALLERY_LIST_ROW_HEIGHT
    : density === "compact"
      ? GALLERY_COMPACT_ROW_HEIGHT
      : GALLERY_ROW_HEIGHT;

  const totalItems = hasNext ? albumEdges.length + 1 : albumEdges.length;
  const rowCount = Math.ceil(totalItems / columns);

  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => rowHeight,
    gap: 4,
    overscan: 3,
    useFlushSync: false,
    scrollMargin: HEADER_HEIGHT,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const lastVisibleIndex = virtualizer.range?.endIndex ?? -1;

  // Re-derive item sizes when the view density changes; the virtualizer memo
  // does not depend on estimateSize, so cached sizes would otherwise persist.
  useEffect(() => {
    virtualizer.measure();
  }, [density, virtualizer]);

  useEffect(() => {
    if (hasNext && !isLoadingNext && lastVisibleIndex >= rowCount - 2) {
      loadNext(GALLERY_PAGE_SIZE);
    }
  }, [hasNext, isLoadingNext, lastVisibleIndex, rowCount, loadNext]);

  return (
    <main
      className={cn(parentClz, "overflow-visible")}
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div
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
              className={cn(isList ? "w-full" : "flex gap-2 md:gap-4")}
              style={{
                height: `${virtualRow.size}px`,
                transform: `translateY(${
                  virtualRow.start - idx * virtualRow.size
                }px)`,
              }}
            >
              {isList ? (
                (() => {
                  const itemIndex = rowStartIndex;
                  const isLoaderRow = itemIndex >= albumEdges.length;
                  if (isLoaderRow) {
                    if (hasNext && !isLoadingNext) {
                      return (
                        <div
                          key="loader"
                          className="flex items-center justify-center h-full text-muted-foreground"
                        >
                          Loading more...
                        </div>
                      );
                    }
                    return null;
                  }
                  return (
                    <AlbumListRow key={virtualRow.key} item={rowItems[0]} />
                  );
                })()
              ) : (
                rowItems.map((edge, colIndex) => {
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
                      {edge?.node ? (
                        <Album
                          album={edge.node}
                          selectionMode={selectionMode}
                          isSelected={selectedIds.has(edge.node.id)}
                          onToggleSelect={onToggleSelect}
                        />
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}

const DENSITY_ORDER: GalleryDensity[] = ["comfortable", "compact", "list"];

const DENSITY_META: Record<
  GalleryDensity,
  { icon: ReactNode; label: string }
> = {
  comfortable: { icon: <LayoutGrid className="h-4 w-4" />, label: "Comfortable" },
  compact: { icon: <Rows3 className="h-4 w-4" />, label: "Compact" },
  list: { icon: <List className="h-4 w-4" />, label: "List" },
};

function Gallery() {
  const isClient = useClientOnly();
  const responsive = useSsrSafeResponsive();
  const { setHeaderContent } = useHeader();
  const [sort, setSort] = useState<GallerySort>("newest");
  const [filters, setFilters] = useState<GalleryFilters>(EMPTY_GALLERY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [density, setDensity] = useLocalStorageState<GalleryDensity>(
    "galleryDensity",
    {
      defaultValue: "comfortable",
      listenStorageChange: true,
    },
  );
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const activeFilters = hasActiveFilters(filters);
  const currentDensity = density ?? "comfortable";

  useEffect(() => {
    setHeaderContent(
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/search">Search</Link>
        </Button>
        <Button
          variant={showFilters || activeFilters ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setShowFilters((prev) => !prev)}
          title="Toggle filters"
        >
          <Funnel className="h-4 w-4" />
        </Button>
        <Select value={sort} onValueChange={(v) => setSort(v as GallerySort)}>
          <SelectTrigger className="h-8 w-[130px] text-xs" title="Sort albums">
            <span className="flex items-center gap-1.5">
              <ArrowDownWideNarrow className="h-4 w-4 shrink-0" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="oldest">Oldest</SelectItem>
            <SelectItem value="title">Title A-Z</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setDensity(
              DENSITY_ORDER[
                (DENSITY_ORDER.indexOf(currentDensity) + 1) %
                  DENSITY_ORDER.length
              ],
            )
          }
          title={`View: ${DENSITY_META[currentDensity].label}`}
        >
          {DENSITY_META[currentDensity].icon}
        </Button>
        <Button
          variant={selectionMode ? "secondary" : "ghost"}
          size="sm"
          onClick={() =>
            selectionMode ? exitSelection() : setSelectionMode(true)
          }
          title="Toggle selection mode"
        >
          <SquareCheck className="h-4 w-4" />
        </Button>
      </div>,
    );
  }, [
    sort,
    showFilters,
    activeFilters,
    currentDensity,
    setDensity,
    selectionMode,
    setHeaderContent,
    exitSelection,
  ]);

  const queryData = useLazyLoadQuery<GalleryQueryType>(
    GalleryQuery,
    buildQueryVariables(sort, filters),
  );
  const { data, hasNext, loadNext, isLoadingNext } = usePaginationFragment<
    GalleryAlbumsRefetchQuery,
    GalleryAlbumsFragment$key
  >(GalleryAlbumsFragment, queryData);
  const albumEdges = data.albums.edges;

  // SSR: render simple grid without virtualizer (requires window)
  if (!isClient) {
    return (
      <>
        <main
          className={cn(parentClz, "overflow-visible")}
          style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 md:gap-4 p-2">
            {albumEdges.map((edge) =>
              edge?.node ? (
                <Album key={edge.node.id} album={edge.node} />
              ) : null,
            )}
          </div>
        </main>
        <AddAlbumButton />
      </>
    );
  }

  return (
    <>
      {showFilters && (
        <div className={cn(parentClz, "pt-2")}>
          <GalleryFilterPanel filters={filters} onChange={setFilters} />
        </div>
      )}
      {albumEdges.length === 0 && !isLoadingNext ? (
        <div
          className={cn(parentClz, "overflow-visible")}
          style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
        >
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
            <p className="text-lg">
              {activeFilters ? "No albums match the filters" : "No albums yet"}
            </p>
            <p className="text-sm">
              {activeFilters
                ? "Try adjusting or clearing the filters"
                : "Add an album to get started"}
            </p>
          </div>
        </div>
      ) : (
        <GalleryVirtualizedContent
          albumEdges={albumEdges}
          hasNext={hasNext}
          loadNext={loadNext}
          isLoadingNext={isLoadingNext}
          responsive={responsive}
          density={currentDensity}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />
      )}
      {selectionMode && (
        <GalleryBulkActions selectedIds={selectedIds} onDone={exitSelection} />
      )}
      <AddAlbumButton />
    </>
  );
}

export default Gallery;
