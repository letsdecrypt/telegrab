import { graphql } from "relay-runtime";
import type { AlbumFragment$key } from "./__generated__/AlbumFragment.graphql.ts";
import type { AlbumParseMutation as AlbumParseMutationType } from "./__generated__/AlbumParseMutation.graphql.ts";
import { useFragment, useMutation } from "react-relay";
import AlbumImage from "./AlbumImage.tsx";
import { generateDocPath } from "../utils.ts";
import Timestamp from "./Timestamp.tsx";
import clsx from "clsx";
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";

const AlbumFragment = graphql`
  fragment AlbumFragment on Album {
    id
    url
    status
    pageDate
    pageTitle
    title
    count
    images(first: 1) {
      nodes {
        ...AlbumImageFragment
      }
    }
  }
`;
const AlbumParseMutation = graphql`
  mutation AlbumParseMutation($input: EnqueueTaskInput!) {
    enqueueTask(input: $input) {
      task {
        id
        innerId
        taskType
      }
    }
  }
`;
type Props = {
  album: AlbumFragment$key;
};
function Album({ album }: Props) {
  const data = useFragment(AlbumFragment, album);
  const [commitMutation, isMutationInFlight] =
    useMutation<AlbumParseMutationType>(AlbumParseMutation);
  useEffect(() => {
    if (data.status === 0 && !isMutationInFlight) {
      commitMutation({
        variables: {
          input: { id: data.id },
        },
      });
    }
  }, [commitMutation, data.id, data.status, isMutationInFlight]);
  const wrapperClz = clsx(
    "w-45 h-80 flex items-end justify-center",
    "wrap-break-word",
    "border rounded shadow-sm",
    "relative",
  );
  if (data.status === 0) {
    return (
      <div className={wrapperClz}>
        <span>{data.url}</span>
      </div>
    );
  }
  const image = data.images.nodes[0];
  const docPath = generateDocPath({ url: data.url })!;
  return (
    <Link to={`/album/${data.id}`}>
      <div className={wrapperClz}>
        <div className="text-gray-500 text-sm absolute top-0 left-0 bg-gray-200/50">
          <div>
            {data.title || data.pageTitle}({data.count})
          </div>
          <Timestamp time={data.pageDate} />
        </div>
        <AlbumImage image={image} docPath={docPath} />
      </div>
    </Link>
  );
}

export default Album;
