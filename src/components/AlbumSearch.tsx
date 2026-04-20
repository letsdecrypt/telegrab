import { graphql, useLazyLoadQuery } from "react-relay";
import type { AlbumSearchQuery as AlbumSearchQueryType } from "./__generated__/AlbumSearchQuery.graphql";
import Album from "./Album";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { parentClz } from "../constants";
import clsx from "clsx";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useHeader } from "../contexts/HeaderContext";

const AlbumSearchQuery = graphql`
  query AlbumSearchQuery($keyword: String!) {
    albumSearch(keyword: $keyword) {
      id
      ...AlbumFragment
    }
  }
`;

interface SearchFormValues {
  keyword: string;
}

export function AlbumSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isPending, startTransition] = useTransition();
  const { setHeaderContent } = useHeader();

  const {
    register,
    handleSubmit,
  } = useForm<SearchFormValues>({
    defaultValues: { keyword: "" },
  });

  const { albumSearch: albums } = useLazyLoadQuery<AlbumSearchQueryType>(
    AlbumSearchQuery,
    { keyword: searchTerm },
    {
      fetchPolicy: "store-or-network",
    },
  );

  const handleSearch = useCallback(
    (data: SearchFormValues) => {
      startTransition(() => {
        setSearchTerm(data.keyword);
      });
    },
    [],
  );

  // Set header content via context
  useEffect(() => {
    setHeaderContent(
      <form
        onSubmit={handleSubmit(handleSearch)}
        className="flex items-center gap-2"
      >
        <Input
          type="text"
          {...register("keyword")}
          placeholder="Search albums..."
          className="w-32 sm:w-48 md:w-64 transition-all duration-300 ease-in-out focus:w-48 sm:focus:w-64 md:focus:w-80"
        />
        <Button type="submit">Search</Button>
      </form>,
    );
  }, [handleSubmit, handleSearch, register, setHeaderContent]);

  return (
    <>
      <div className={clsx("p-4", parentClz)}>
        {searchTerm && (
          <div className="mb-4 text-muted-foreground flex items-center gap-2">
            <span>Search results: {albums.length} records</span>
            {albums.length === 10 && (
              <span className="text-sm">(10 records max)</span>
            )}
            {isPending && (
              <span className="text-primary animate-pulse">Loading...</span>
            )}
          </div>
        )}

        {isPending && searchTerm ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, index) => (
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
          </>
        )}
      </div>
    </>
  );
}
