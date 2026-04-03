import { graphql } from "relay-runtime";
import type { AlbumFragment$key } from "./__generated__/AlbumFragment.graphql.ts";
import type { AlbumParseMutation as AlbumParseMut } from "./__generated__/AlbumParseMutation.graphql.ts";
import { useFragment, useMutation } from "react-relay";
import AlbumImage from "./AlbumImage.tsx";
import { generateDocPath } from "../utils.ts";
import Timestamp from "./Timestamp.tsx";
import { useEffect } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import useDownloadStore from "@/stores/downloadStore.ts";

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
  const [commitMutation] = useMutation<AlbumParseMut>(AlbumParseMutation);
  const { markAsRequested, isRequested } = useDownloadStore();
  useEffect(() => {
    if (data.status === 0 && !isRequested(data.id)) {
      markAsRequested(data.id);
      commitMutation({
        variables: {
          input: { id: data.id },
        },
      });
    }
  }, [commitMutation, data.id, data.status, isRequested, markAsRequested]);

  const image = data.images.nodes[0];
  const docPath = generateDocPath({ url: data.url })!;

  if (data.status === 0) {
    return (
      <Card className="overflow-hidden h-full">
        <CardHeader className="p-3">
          <CardTitle className="text-sm font-medium line-clamp-2">
            {data.url}
          </CardTitle>
        </CardHeader>
      </Card>
    );
  }

  return (
    <a href={`/#/album/${data.id}`} target="_blank" className="block h-full">
      <Card className="overflow-hidden h-full hover:shadow-lg transition-shadow">
        <div className="aspect-3/4 flex justify-center relative overflow-hidden bg-muted">
          <AlbumImage image={image} docPath={docPath} />
        </div>
        <CardHeader className="p-3">
          <CardTitle className="text-sm font-medium line-clamp-2">
            {data.title || data.pageTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0 text-xs text-muted-foreground">
          <span>{data.count} 张图片</span>
        </CardContent>
        <CardFooter className="p-3 pt-0">
          <Timestamp time={data.pageDate} />
        </CardFooter>
      </Card>
    </a>
  );
}

export default Album;
