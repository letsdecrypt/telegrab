import { graphql, useLazyLoadQuery } from "react-relay";
import type { AlbumSearchQuery as AlbumSearchQueryType } from "./__generated__/AlbumSearchQuery.graphql";
import Album from "./Album";
import { useCallback, useRef, useState, useTransition, Suspense } from "react";
import { parentClz } from "../constants";
import clsx from "clsx";
import { SearchSkeleton } from "./SkeletonFallbacks";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowRightToLine, Rows3 } from "lucide-react";
import {
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { debounce } from "es-toolkit";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const AlbumSearchQuery = graphql`
  query AlbumSearchQuery(
    $keyword: String!
    $page: Int = 1
    $pageSize: Int = 10
  ) {
    albumSearch(keyword: $keyword, page: $page, pageSize: $pageSize) {
      albums {
        id
        ...AlbumFragment
      }
      total
      totalPages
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

function AlbumSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [jumpInput, setJumpInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const isComposingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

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

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      debouncedSearch.cancel();
      startTransition(() => {
        setSearchTerm(inputRef.current?.value ?? "");
        setPage(1);
      });
    },
    [debouncedSearch],
  );

  const { albumSearch } = useLazyLoadQuery<AlbumSearchQueryType>(
    AlbumSearchQuery,
    { keyword: searchTerm, page, pageSize },
    {
      fetchPolicy: "store-or-network",
    },
  );

  const albums = albumSearch?.albums ?? [];
  const total = albumSearch?.total ?? 0;
  const totalPages = albumSearch?.totalPages ?? 0;

  return (
    <div className={clsx("p-4", parentClz)}>
      <form onSubmit={handleSearch} className="mb-4 flex justify-center">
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

      {searchTerm && (
        <div className="mb-4 text-muted-foreground flex items-center gap-2">
          <span>Search results: {total} records</span>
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
                <Album album={album} />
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

              <Separator orientation="vertical" className="h-6" />

              <div className="flex items-center gap-1.5">
                <Rows3 className="h-4 w-4 text-muted-foreground" />
                <Select
                  value={String(pageSize)}
                  onValueChange={(val) => {
                    const newSize = Number(val);
                    setPageSize(newSize);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-8 w-[70px]">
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
              </div>

              <Separator orientation="vertical" className="h-6" />

              <div className="flex items-center gap-1.5">
                <ArrowRightToLine className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const p = Number(jumpInput);
                      if (p >= 1 && p <= totalPages) {
                        setPage(p);
                      }
                      setJumpInput("");
                    }
                  }}
                  className="h-8 w-16 text-center"
                  placeholder={`${page}`}
                />
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

/** Route entry for `/search`: search with suspense skeleton */
export function SearchPage() {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <AlbumSearch />
    </Suspense>
  );
}

export default SearchPage;
