import { graphql } from "relay-runtime";
import { useLazyLoadQuery, usePaginationFragment } from "react-relay";
import type { AlbumBrowseQuery as AlbumBrowseQueryType } from "./__generated__/AlbumBrowseQuery.graphql.ts";
import type { AlbumBrowseFragment$key } from "./__generated__/AlbumBrowseFragment.graphql.ts";
import type { AlbumImagesRefetchQuery } from "./__generated__/AlbumImagesRefetchQuery.graphql.ts";
import { generateDocPath } from "../utils.ts";
import Timestamp from "./Timestamp.tsx";
import AlbumImage from "./AlbumImage.tsx";
import InfiniteScrollTrigger from "./InfiniteScrollTrigger.tsx";
import Header from "./Header.tsx";
import clsx from "clsx";

const AlbumBrowseQuery = graphql`
  query AlbumBrowseQuery($albumId: String!) {
    node(id: $albumId) {
      ...AlbumBrowseFragment
    }
  }
`;

const AlbumBrowseFragment = graphql`
  fragment AlbumBrowseFragment on Album
  @argumentDefinitions(
    cursor: { type: "String" }
    count: { type: "Int", defaultValue: 3 }
  )
  @refetchable(queryName: "AlbumImagesRefetchQuery") {
    pageTitle
    pageDate
    title
    url
    images(after: $cursor, first: $count)
      @connection(key: "AlbumBrowseFragment_images") {
      pageInfo {
        hasNextPage
        hasPreviousPage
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
function AlbumBrowse(props: Props) {
  const queryData = useLazyLoadQuery<AlbumBrowseQueryType>(AlbumBrowseQuery, {
    albumId: props.id,
  });
  const { data, loadNext, isLoadingNext, hasNext } = usePaginationFragment<
    AlbumImagesRefetchQuery,
    AlbumBrowseFragment$key
  >(AlbumBrowseFragment, queryData.node);
  function onEndReached() {
    loadNext(1);
  }
  if (!data) {
    return <div>Empty Content</div>;
  }
  const docPath = generateDocPath({ url: data.url })!;
  const imageEdges = data.images.edges;
  return (
    <div>
      <Header>
        <div>{data.title || data.pageTitle}</div>
        <div>
          <Timestamp time={data.pageDate} />
        </div>
      </Header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        {imageEdges.map((image) => (
          <div
            key={image.node.id}
            className=" w-full lg:w-3/4 h-auto px-4 py-2"
          >
            <AlbumImage image={image.node} docPath={docPath} />
          </div>
        ))}
        {hasNext && (
          <div className="w-3/4 text-center px-4 py-2">
            <button
              onClick={onEndReached}
              disabled={isLoadingNext}
              className={clsx(
                "px-4 py-2 lg:px-6 lg:py-3",
                "bg-blue-500 text-white rounded-lg",
                "hover:bg-blue-600 transition-colors",
              )}
            >
              Load More
            </button>
          </div>
        )}
      </main>
      <InfiniteScrollTrigger
        onEndReached={onEndReached}
        isLoadingNext={isLoadingNext}
        hasNext={hasNext}
      />
    </div>
  );
}

export default AlbumBrowse;
