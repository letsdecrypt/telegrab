import { graphql } from "relay-runtime";
import { useFragment, useMutation } from "react-relay";
import { generatePicUrl } from "../utils.ts";
import { useEffect } from "react";
import type { AlbumImageFragment$key } from "./__generated__/AlbumImageFragment.graphql.ts";
import type { AlbumImageDownloadMutation as AlbumImageDownloadMutationType } from "./__generated__/AlbumImageDownloadMutation.graphql.ts";

// todo: if not downloaded, enqueue pic download task

const AlbumImageFragment = graphql`
  fragment AlbumImageFragment on Image {
    id
    status
    seq
    url
  }
`;

const AlbumImageDownloadMutation = graphql`
  mutation AlbumImageDownloadMutation($input: EnqueueTaskInput!) {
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
  image: AlbumImageFragment$key;
  docPath: string;
};
function AlbumImage({ image, docPath }: Props) {
  const data = useFragment(AlbumImageFragment, image);
  const [commitMutation, isMutationInFlight] =
    useMutation<AlbumImageDownloadMutationType>(AlbumImageDownloadMutation);

  useEffect(() => {
    if (data.status === 0 && !isMutationInFlight) {
      commitMutation({
        variables: {
          input: { id: data.id },
        },
      });
    }
  }, [data.status]);

  if (data.status === 0) {
    return <div className="w-auto h-100 text-center">No Image</div>;
  }
  const localPic = generatePicUrl({ url: data.url, seq: data.seq }, 1);
  return (
    <img
      key={localPic.seq}
      className="w-auto h-100"
      loading="lazy"
      src={`/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`}
      alt={localPic.seq.toString()}
    />
  );
}

export default AlbumImage;
