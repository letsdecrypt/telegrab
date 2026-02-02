import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { GalleryQuery as GalleryQueryType } from "./__generated__/GalleryQuery.graphql.ts";
import type { GalleryAlbumsRefetchQuery } from "./__generated__/GalleryAlbumsRefetchQuery.graphql.ts";
import type { GalleryAlbumsFragment$key } from "./__generated__/GalleryAlbumsFragment.graphql.ts";
import Album from "./Album.tsx";
import InfiniteScrollTrigger from "./InfiniteScrollTrigger.tsx";
import clsx from "clsx";

const GalleryQuery = graphql`
  query GalleryQuery {
    ...GalleryAlbumsFragment
  }
`;

const GalleryAlbumsFragment = graphql`
  fragment GalleryAlbumsFragment on QueryRoot
  @argumentDefinitions(
    cursor: { type: "String" }
    count: { type: "Int", defaultValue: 5 }
  )
  @refetchable(queryName: "GalleryAlbumsRefetchQuery") {
    albums(after: $cursor, first: $count)
      @connection(key: "GalleryAlbumsFragment_albums") {
      pageInfo {
        hasNextPage
        hasPreviousPage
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
function Gallery() {
  const queryData = useLazyLoadQuery<GalleryQueryType>(GalleryQuery, {});
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    GalleryAlbumsRefetchQuery,
    GalleryAlbumsFragment$key
  >(GalleryAlbumsFragment, queryData);
  function onEndReached() {
    loadNext(5);
  }
  const albumEdges = data.albums.edges;
  return (
    <main className="pt-12 px-4 max-w-7xl mx-auto py-6">
      <div
        className={clsx(
          "grid",
          "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
          "gap-2 md:gap-4 lg:gap-6 xl:gap-8",
        )}
      >
        {albumEdges.map((albumEdge) => (
          <Album album={albumEdge.node} key={albumEdge.node.id} />
        ))}
      </div>
      <InfiniteScrollTrigger
        onEndReached={onEndReached}
        hasNext={hasNext}
        isLoadingNext={isLoadingNext}
      />
    </main>
  );
}

export default Gallery;
