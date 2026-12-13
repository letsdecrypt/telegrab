import { graphql, useLazyLoadQuery } from "react-relay";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import { useSsrSafeResponsive } from "@/hooks/useSsrSafeResponsive";
import { useClientOnly } from "@/hooks/useClientOnly";
import { HEADER_HEIGHT, parentClz } from "@/constants";
import { getColumns, GALLERY_ROW_HEIGHT } from "@/utils";
import useWindowHeight from "@/hooks/useWindowHeight";
import Album from "./Album";
import type { TagAlbumsQuery } from "./__generated__/TagAlbumsQuery.graphql";
import type { AlbumFragment$key } from "./__generated__/AlbumFragment.graphql";

const TagAlbumsQuery = graphql`
  query TagAlbumsQuery($tagId: ID!) {
    tag(id: $tagId) {
      id
      name
      description
      albums {
        edges {
          node {
            id
            ...AlbumFragment
          }
        }
      }
    }
  }
`;

type Props = {
  tagId: string;
};

function TagAlbumsVirtualized({
  albumEdges,
  columns,
  availableHeight,
  tagData,
}: {
  albumEdges: ReadonlyArray<{ node?: { id: string } | null } | null>;
  columns: number;
  availableHeight: number;
  tagData: { name: string; description: string | null | undefined };
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const rowHeight = GALLERY_ROW_HEIGHT;

  const totalItems = albumEdges.length;
  const rowCount = Math.ceil(totalItems / columns);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    gap: 4,
    overscan: 3,
    useFlushSync: false,
  });

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <div className={parentClz} style={{ height: `${availableHeight}px` }}>
      <div className="p-4 border-b">
        <h1 className="text-2xl font-bold">{tagData.name}</h1>
        {tagData.description && (
          <p className="text-muted-foreground mt-1">{tagData.description}</p>
        )}
        <p className="text-sm text-muted-foreground mt-2">
          {totalItems} album{totalItems !== 1 ? "s" : ""} with this tag
        </p>
      </div>

      {totalItems === 0 ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <p>No albums with this tag</p>
        </div>
      ) : (
        <main
          ref={parentRef}
          className={parentClz}
          style={{ height: `${availableHeight - 100}px` }}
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
                  className="flex gap-2 md:gap-4"
                  style={{
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${
                      virtualRow.start - idx * virtualRow.size
                    }px)`,
                  }}
                >
                  {rowItems.map(
                    (
                      edge: { node?: { id: string } | null } | null,
                      colIndex: number,
                    ) => {
                      const itemIndex = rowStartIndex + colIndex;
                      if (itemIndex >= albumEdges.length) {
                        return <div key={colIndex} className="flex-1 w-0" />;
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
                              album={edge.node as unknown as AlbumFragment$key}
                            />
                          ) : null}
                        </div>
                      );
                    },
                  )}
                </div>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
}

function TagAlbums({ tagId }: Props) {
  const isClient = useClientOnly();
  const windowHeight = useWindowHeight();
  const responsive = useSsrSafeResponsive();
  const availableHeight = windowHeight - HEADER_HEIGHT;

  const queryData = useLazyLoadQuery<TagAlbumsQuery>(TagAlbumsQuery, { tagId });
  const data = queryData.tag;

  if (!data) {
    return (
      <div className={parentClz} style={{ height: `${availableHeight}px` }}>
        <div className="flex items-center justify-center h-full text-muted-foreground">
          <p>Tag not found</p>
        </div>
      </div>
    );
  }

  const albumEdges = data.albums?.edges ?? [];
  const columns = getColumns(responsive);

  // SSR: render simple grid without virtualizer
  if (!isClient) {
    return (
      <div className={parentClz} style={{ height: `${availableHeight}px` }}>
        <div className="p-4 border-b">
          <h1 className="text-2xl font-bold">{data.name}</h1>
          {data.description && (
            <p className="text-muted-foreground mt-1">{data.description}</p>
          )}
          <p className="text-sm text-muted-foreground mt-2">
            {albumEdges.length} album{albumEdges.length !== 1 ? "s" : ""} with
            this tag
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 md:gap-4 p-2">
          {albumEdges.map((edge) =>
            edge?.node ? (
              <Album
                key={edge.node.id}
                album={edge.node as unknown as AlbumFragment$key}
              />
            ) : null,
          )}
        </div>
      </div>
    );
  }

  return (
    <TagAlbumsVirtualized
      albumEdges={albumEdges}
      columns={columns}
      availableHeight={availableHeight}
      tagData={{ name: data.name, description: data.description }}
    />
  );
}

export default TagAlbums;
