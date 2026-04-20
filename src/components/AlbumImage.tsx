import { graphql } from "relay-runtime";
import { useFragment, useMutation } from "react-relay";
import { generatePicUrl } from "../utils";
import { useCallback, useEffect } from "react";
import type { AlbumImageFragment$key } from "./__generated__/AlbumImageFragment.graphql";
import type { AlbumImageDownloadMutation as AlbumImageDownloadMutationType } from "./__generated__/AlbumImageDownloadMutation.graphql";
import { Skeleton } from "@/components/ui/skeleton";
import useDownloadStore from "@/stores/downloadStore";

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
  emptyHeight?: number;
  image: AlbumImageFragment$key;
  docPath: string;
};
function AlbumImage({ image, docPath, emptyHeight }: Props) {
  const data = useFragment(AlbumImageFragment, image);
  const [commitMutation] = useMutation<AlbumImageDownloadMutationType>(
    AlbumImageDownloadMutation,
  );

  const { markAsRequested, isRequested } = useDownloadStore();

  const requestDownload = useCallback(
    (imageId: string) => {
      commitMutation({
        variables: {
          input: { id: imageId },
        },
      });
    },
    [commitMutation],
  );

  useEffect(() => {
    if (data.status === 0 && !isRequested(data.id)) {
      markAsRequested(data.id);
      requestDownload(data.id);
    }
  }, [data.id, data.status, isRequested, markAsRequested, requestDownload]);

  if (data.status === 0) {
    return (
      <div
        className="w-full flex items-center justify-center bg-muted p-4"
        style={{
          height: emptyHeight,
        }}
      >
        <Skeleton className="w-full h-full" />
      </div>
    );
  }
  const localPic = generatePicUrl({ url: data.url, seq: data.seq }, 1);
  return (
    <img
      key={localPic.seq}
      className="max-w-full max-h-full w-auto h-auto object-contain"
      loading="lazy"
      src={`/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`}
      alt={localPic.seq.toString()}
    />
  );
}

export default AlbumImage;
