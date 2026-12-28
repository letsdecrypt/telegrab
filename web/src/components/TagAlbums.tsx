/* eslint-disable react-hooks/incompatible-library -- @tanstack/react-virtual is incompatible with the React Compiler lint pass */
import { graphql, useLazyLoadQuery } from "react-relay";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef, Suspense } from "react";
import { useResponsive } from "ahooks";
import { useRouter } from "@tanstack/react-router";
import { HEADER_HEIGHT, parentClz } from "@/constants";
import { getColumns, GALLERY_ROW_HEIGHT } from "@/utils";
import useWindowHeight from "@/hooks/useWindowHeight";
import { Route } from "../routes/tag/$id";
import { TagPageSkeleton } from "./SkeletonFallbacks";
import Album from "./Album";
import type { TagAlbumsQuery } from "./__generated__/TagAlbumsQuery.graphql";
import type { AlbumFragment$key } from "@/graphql/__generated__/AlbumFragment.graphql";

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
      relatedTags(first: 8) {
        id
        name
        albumCount
      }
    }
  }
`;

type Props = {
  tagId: string;
};

/** Related-tag chip that navigates to that tag's album page */
function RelatedTagChip({ tag }: { tag: RelatedTag }) {
  const router = useRouter();
  return (
    <button
      onClick={() => router.navigate({ to: "/tag/$id", params: { id: tag.id } })}
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
      title={`${tag.albumCount} album(s) shared with this tag`}
    >
      {tag.name}
      <span className="tabular-nums opacity-70">{tag.albumCount}</span>
    </button>
  );
}

type RelatedTag = {
  id: string;
  name: string;
  albumCount: number;
};

function TagAlbumsVirtualized({
  albumEdges,
  columns,
  availableHeight,
  tagData,
  relatedTags,
}: {
  albumEdges: ReadonlyArray<{ node?: { id: string } | null } | null>;
  columns: number;
  availableHeight: number;
  tagData: { name: string; description: string | null | undefined };
  relatedTags: ReadonlyArray<RelatedTag>;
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
        {relatedTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            <span className="text-xs text-muted-foreground mr-1">
              Related tags
            </span>
            {relatedTags.map((tag) => (
              <RelatedTagChip key={tag.id} tag={tag} />
            ))}
          </div>
        )}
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
  const windowHeight = useWindowHeight();
  const responsive = useResponsive();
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
  const relatedTags = data.relatedTags ?? [];

  return (
    <TagAlbumsVirtualized
      albumEdges={albumEdges}
      columns={columns}
      availableHeight={availableHeight}
      tagData={{ name: data.name, description: data.description }}
      relatedTags={relatedTags}
    />
  );
}

/** Route entry for `/tag/$id`: albums of a tag with suspense skeleton */
export function TagAlbumsPage() {
  const { id } = Route.useParams();
  return (
    <Suspense fallback={<TagPageSkeleton />}>
      <TagAlbums tagId={id} />
    </Suspense>
  );
}

export default TagAlbumsPage;
