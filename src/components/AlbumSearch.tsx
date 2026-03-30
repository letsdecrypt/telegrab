import { graphql, useLazyLoadQuery } from "react-relay";
import type { AlbumSearchQuery as AlbumSearchQueryType } from "./__generated__/AlbumSearchQuery.graphql";
import Album from "./Album.tsx";
import { useCallback, useState, useTransition } from "react";
import { parentClz } from "../constants.ts";
import Header from "./Header.tsx";
import clsx from "clsx";

const AlbumSearchQuery = graphql`
  query AlbumSearchQuery($keyword: String!) {
    albumSearch(keyword: $keyword) {
      id
      ...AlbumFragment
    }
  }
`;

export function AlbumSearch() {
  const [keyword, setKeyword] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isPending, startTransition] = useTransition();

  const { albumSearch: albums } = useLazyLoadQuery<AlbumSearchQueryType>(
    AlbumSearchQuery,
    { keyword: searchTerm },
    {
      fetchPolicy: "store-or-network",
    },
  );

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      startTransition(() => {
        setSearchTerm(keyword);
      });
    },
    [keyword],
  );

  return (
    <>
      <Header>
        <form onSubmit={handleSearch} className="m-6">
          <div className="flex gap-2">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索专辑..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              搜索
            </button>
          </div>
        </form>
      </Header>
      <div className={clsx("p-4", parentClz)}>
        {searchTerm && (
          <div className="mb-4 text-gray-600 flex items-center gap-2">
            <span>
              搜索结果：{albums.length} 条记录
            </span>
            {albums.length === 10 && (
              <span className="ml-2 text-sm">(最多显示 10 条)</span>
            )}
            {isPending && (
              <span className="text-blue-500 animate-pulse">加载中...</span>
            )}
          </div>
        )}

        {isPending && searchTerm ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse bg-gray-200 rounded-lg h-64"
              />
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
              <div className="text-center text-gray-500 mt-8">
                请输入关键词开始搜索
              </div>
            )}

            {searchTerm && albums.length === 0 && (
              <div className="text-center text-gray-500 mt-8">
                未找到匹配的专辑
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
