import { graphql, useLazyLoadQuery } from "react-relay";
import type { AlbumSearchQuery as AlbumSearchQueryType } from "./__generated__/AlbumSearchQuery.graphql";
import type { AlbumSearchTagsQuery as SearchTagsQueryType } from "./__generated__/AlbumSearchTagsQuery.graphql";
import Album from "./Album";
import { useCallback, useRef, useState, useTransition, Suspense } from "react";
import { parentClz } from "@/constants";
import clsx from "clsx";
import { SearchSkeleton } from "./SkeletonFallbacks";
import {
  Button,
  Input,
  NoData,
  Pagination,
  Skeleton,
} from "@animal-island/react";
import { debounce } from "es-toolkit";
import { useLocalStorageState } from "ahooks";
import { cn } from "@/lib/utils";
import { History, X } from "@/lib/icons";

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
          type="text"
          size="small"
          onClick={() => onPick(term)}
        >
          {term}
        </Button>
      ))}
      <Button
        type="text"
        size="small"
        title="Clear search history"
        aria-label="Clear search history"
        icon={<X />}
        onClick={onClear}
      />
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
      type={selected ? "primary" : "default"}
      size="small"
      className={cn(selected && "gap-1")}
      icon={selected ? <X /> : undefined}
      onClick={onToggle}
    >
      {tag.name}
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
    setPage(1);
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
            type="text"
            size="small"
            onClick={() => {
              setSelectedTagIds([]);
              setPage(1);
            }}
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
            <Skeleton
              key={index}
              loading
              variant="rect"
              widthValue="100%"
              heightValue={256}
            />
          ))}
        </div>
      ) : (
        <>
          {!searchTerm ? (
            <NoData
              variant="search"
              description="Please enter a keyword to search"
            />
          ) : albums.length === 0 ? (
            <NoData variant="search" title="No matching albums found" />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {albums.map((album) => (
                <div key={album.id}>
                  <Album album={album} searchTerm={searchTerm || null} />
                </div>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-6 flex justify-center">
              <Pagination
                total={total}
                current={page}
                pageSize={pageSize}
                showSizeChanger
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                showTotal
                onChange={(nextPage, nextSize) => {
                  if (nextSize !== pageSize) {
                    setPageSize(nextSize);
                    setPage(1);
                  } else {
                    setPage(nextPage);
                  }
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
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
