import { graphql } from "relay-runtime";
import type { AlbumFragment$key } from "./__generated__/AlbumFragment.graphql";
import { useFragment } from "react-relay";
import AlbumImage from "./AlbumImage";
import { generateDocPath } from "../utils";
import Timestamp from "./Timestamp";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@tanstack/react-router";
import { useEnqueueTask } from "@/hooks/useEnqueueTask";

const AlbumFragment = graphql`
  fragment AlbumFragment on Album {
    id
    url
    status
    pageDate
    pageTitle
    title
    count
    tags {
      id
      name
    }
    images(first: 1) {
      nodes {
        ...AlbumImageFragment
      }
    }
  }
`;

type Props = {
  album: AlbumFragment$key;
};
function Album({ album }: Props) {
  const data = useFragment(AlbumFragment, album);
  useEnqueueTask(data.id, "ALBUM_PARSE", data.status);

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
    <Link to="/album/$id" params={{ id: data.id }} className="block h-full">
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
          <span>{data.count} p</span>
        </CardContent>
        <CardFooter className="p-3 pt-0">
          <Timestamp time={data.pageDate} />
        </CardFooter>
      </Card>
    </Link>
  );
}

export default Album;
