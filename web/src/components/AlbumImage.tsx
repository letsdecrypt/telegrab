import { graphql, useFragment } from "react-relay";
import { useState } from "react";
import { generatePicUrl } from "../utils";
import type { AlbumImageFragment$key } from "./__generated__/AlbumImageFragment.graphql";
import { Skeleton } from "@/components/ui/skeleton";
import { useEnqueueTask } from "@/hooks/useEnqueueTask";

const AlbumImageFragment = graphql`
  fragment AlbumImageFragment on Image {
    id
    status
    seq
    url
  }
`;

type Props = {
  emptyHeight?: number;
  image: AlbumImageFragment$key;
  docPath: string;
};
function AlbumImage({ image, docPath, emptyHeight }: Props) {
  const data = useFragment(AlbumImageFragment, image);
  useEnqueueTask(data.id, "IMAGE_DOWNLOAD", data.status);
  const [loaded, setLoaded] = useState(false);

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
      className={`max-w-full max-h-full w-auto h-auto object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      loading="lazy"
      src={`/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`}
      alt={localPic.seq.toString()}
      onLoad={() => setLoaded(true)}
    />
  );
}

export default AlbumImage;
