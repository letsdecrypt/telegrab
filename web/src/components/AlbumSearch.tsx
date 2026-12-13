import { graphql, useLazyLoadQuery } from "react-relay";
import type { AlbumSearchQuery as AlbumSearchQueryType } from "./__generated__/AlbumSearchQuery.graphql";
import type { AlbumSearchTagsQuery as SearchTagsQueryType } from "./__generated__/AlbumSearchTagsQuery.graphql";
import Album from "./Album";
import { useCallback, useRef, useState, useTransition, Suspense } from "react";
import { parentClz } from "@/constants";
import clsx from "clsx";
import { SearchSkeleton } from "./SkeletonFallbacks";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { debounce } from "es-toolkit";
import { useLocalStorageState } from "ahooks";
import { cn } from "@/lib/utils";
import { History, X } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const SEARCH_HISTORY_KEY = "searchHistory";
const SEARCH_HISTORY_MAX = 12;

const AlbumSearchQuery = graphql`
  query AlbumSearchQuery(
    $keyword: String!
    $page: Int = 1
    $pageSize: Int = 10
    $tagIds: [ID!]
  ) {
    albumSearch(
      keyword: $keyword
      page: $page
      pageSize: $pageSize
      tagIds: $tagIds
    ) {
      albums {
        id
        ...AlbumFragment
      }
      total
      totalPages
    }
  }
`;

const AlbumSearchTagsQuery = graphql`
  query AlbumSearchTagsQuery {
    tags {
      id
      name
      albumCount
    }
  }
`;

function getPageNumbers(
  current: number,
  total: number,
): (number | "ellipsis")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  if (current > 3) {
    pages.push("ellipsis");
  }
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  if (current < total - 2) {
    pages.push("ellipsis");
  }
  pages.push(total);
  return pages;
}

/** Recent-search chips with clear */
function SearchHistory({
  history,
  onPick,
  onClear,
}: {
  history: string[];
  onPick: (term: string) => void;
  onClear: () => void;
}) {
  if (history.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-2">
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <History className="h-3 w-3" />
        Recent
      </span>
      {history.map((term) => (
        <Button
          key={term}
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs"
          onClick={() => onPick(term)}
        >
          {term}
        </Button>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-1.5 text-xs text-muted-foreground"
        onClick={onClear}
      >
        <X className="h-3 w-3" />
      </Button>
    </div>
  );
}

/** Tag chip: toggles selection when not selected, removes when selected */
function TagChip({
  tag,
  selected,
  onToggle,
}: {
  tag: { id: string; name: string };
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      variant={selected ? "secondary" : "outline"}
      size="sm"
      className={cn("h-6 px-2 text-xs", selected && "gap-1")}
      onClick={onToggle}
    >
      {tag.name}
      {selected && <X className="h-3 w-3" />}
    </Button>
  );
}

function AlbumSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const isComposingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [history, setHistory] = useLocalStorageState<string[]>(SEARCH_HISTORY_KEY, {
    defaultValue: [],
    listenStorageChange: true,
  });

  // Debounced search: trigger query 300ms after user stops typing
  const debouncedSearch = useRef(
    debounce((value: string) => {
      startTransition(() => {
        setSearchTerm(value);
        setPage(1);
      });
    }, 300),
  ).current;

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!isComposingRef.current) {
        debouncedSearch(e.target.value);
      }
    },
    [debouncedSearch, isComposingRef],
  );

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e: React.CompositionEvent<HTMLInputElement>) => {
      isComposingRef.current = false;
      debouncedSearch((e.target as HTMLInputElement).value);
    },
    [debouncedSearch, isComposingRef],
  );

  const commitSearch = useCallback(
    (raw: string) => {
      const term = raw.trim();
      startTransition(() => {
        setSearchTerm(term);
        setPage(1);
      });
      if (term) {
        setHistory((prev) => [term, ...(prev ?? []).filter((t) => t !== term)].slice(0, SEARCH_HISTORY_MAX));
      }
    },
    [setHistory],
  );

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      debouncedSearch.cancel();
      commitSearch(inputRef.current?.value ?? "");
    },
    [debouncedSearch, commitSearch],
  );

  const toggleTag = (id: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
  };

  const queryVariables = {
    keyword: searchTerm,
    page,
    pageSize,
    tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
  };
  const { albumSearch } = useLazyLoadQuery<AlbumSearchQueryType>(
    AlbumSearchQuery,
    queryVariables,
    { fetchPolicy: "store-or-network" },
  );
  const tags = useLazyLoadQuery<SearchTagsQueryType>(AlbumSearchTagsQuery, {}).tags;

  const albums = albumSearch?.albums ?? [];
  const total = albumSearch?.total ?? 0;
  const totalPages = albumSearch?.totalPages ?? 0;

  return (
    <div className={clsx("p-4", parentClz)}>
      <form onSubmit={handleSearch} className="mb-2 flex justify-center">
        <Input
          ref={inputRef}
          type="text"
          defaultValue={searchTerm}
          onChange={handleInputChange}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          placeholder="Search albums..."
          className="w-full sm:w-64"
        />
      </form>

      <SearchHistory
        history={history}
        onPick={(term) => {
          if (inputRef.current) inputRef.current.value = term;
          commitSearch(term);
        }}
        onClear={() => setHistory([])}
      />

      <div className="flex flex-wrap items-center gap-1.5 mb-4">
        <span className="text-xs text-muted-foreground mr-1">Filter by tag</span>
        {tags.map((tag) => (
          <TagChip
            key={tag.id}
            tag={tag}
            selected={selectedTagIds.includes(tag.id)}
            onToggle={() => toggleTag(tag.id)}
          />
        ))}
        {selectedTagIds.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-xs text-muted-foreground"
            onClick={() => setSelectedTagIds([])}
          >
            Clear tags
          </Button>
        )}
      </div>

      {searchTerm && (
        <div className="mb-4 text-muted-foreground flex items-center gap-2">
          <span>
            Search results: {total} records
            {selectedTagIds.length > 0 && " (tag filtered)"}
          </span>
          {isPending && (
            <span className="text-primary animate-pulse">Loading...</span>
          )}
        </div>
      )}

      {isPending && searchTerm ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {Array.from({ length: pageSize }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-lg" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {albums.map((album) => (
              <div key={album.id}>
                <Album album={album} searchTerm={searchTerm || null} />
              </div>
            ))}
          </div>

          {!searchTerm && (
            <div className="text-center text-muted-foreground mt-8">
              Please enter a keyword to search
            </div>
          )}

          {searchTerm && albums.length === 0 && (
            <div className="text-center text-muted-foreground mt-8">
              No matching albums found
            </div>
          )}

          {totalPages > 1 && (
            <nav
              className="mt-6 flex items-center justify-center gap-2"
              aria-label="pagination"
            >
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => page > 1 && setPage((p) => p - 1)}
                    disabled={page <= 1}
                  />
                </PaginationItem>
                {getPageNumbers(page, totalPages).map((p, i) =>
                  p === "ellipsis" ? (
                    <PaginationItem key={`ellipsis-${i}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={p}>
                      <PaginationLink
                        isActive={p === page}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </PaginationLink>
                    </PaginationItem>
                  ),
                )}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => page < totalPages && setPage((p) => p + 1)}
                    disabled={page >= totalPages}
                  />
                </PaginationItem>
              </PaginationContent>
            </nav>
          )}

          <div className="mt-6 flex items-center justify-center gap-2 text-sm">
            <span className="text-muted-foreground">Page size</span>
            <PageSizeSelect
              value={pageSize}
              onChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function PageSizeSelect({
  value,
  onChange,
}: {
  value: number;
  onChange: (size: number) => void;
}) {
  return (
    <Select
      value={String(value)}
      onValueChange={(v) => onChange(Number(v))}
    >
      <SelectTrigger className="h-8 w-20">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PAGE_SIZE_OPTIONS.map((size) => (
          <SelectItem key={size} value={String(size)}>
            {size}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SearchPage() {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <AlbumSearch />
    </Suspense>
  );
}

export default SearchPage;
