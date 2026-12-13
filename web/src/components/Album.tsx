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
import { FavoriteHeart } from "./FavoriteHeart";

export const AlbumFragment = graphql`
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
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
};
function Album({ album, selectionMode, isSelected, onToggleSelect }: Props) {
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

  const card = (
    <Card
      className={
        "overflow-hidden h-full transition-shadow " +
        (selectionMode
          ? isSelected
            ? "ring-2 ring-primary shadow-lg"
            : "hover:shadow-md"
          : "hover:shadow-lg")
      }
    >
      <div className="aspect-3/4 flex justify-center relative overflow-hidden bg-muted">
        <AlbumImage image={image} docPath={docPath} />
        {selectionMode && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect?.(data.id)}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-2 left-2 h-5 w-5 accent-primary cursor-pointer"
            aria-label={`select album ${data.title ?? data.id}`}
          />
        )}
        {!selectionMode && (
          <div className="absolute top-2 right-2">
            <FavoriteHeart albumId={data.id} title={data.title ?? data.pageTitle ?? data.url} />
          </div>
        )}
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
  );

  if (selectionMode) {
    return (
      <div
        className="block h-full cursor-pointer"
        onClick={() => onToggleSelect?.(data.id)}
      >
        {card}
      </div>
    );
  }

  return (
    <Link to="/album/$id" params={{ id: data.id }} className="block h-full">
      {card}
    </Link>
  );
}

export default Album;
