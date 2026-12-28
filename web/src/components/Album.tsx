import type { AlbumFragment$key } from "@/graphql/__generated__/AlbumFragment.graphql";
import { useFragment } from "react-relay";
import { AlbumFragment } from "@/graphql/fragments";
import AlbumImage from "./AlbumImage";
import { generateDocPath } from "../utils";
import Timestamp from "./Timestamp";
import { Card, Checkbox } from "@animal-island/react";
import { Link } from "@tanstack/react-router";
import { useEnqueueTask } from "@/hooks/useEnqueueTask";
import { FavoriteHeart } from "./FavoriteHeart";

type Props = {
  album: AlbumFragment$key;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  /** When set, matching substrings in titles are highlighted */
  searchTerm?: string | null;
};

/** Highlight occurrences of `term` (case-insensitive) inside `text` */
export function Highlight({
  text,
  term,
}: {
  text: string | null | undefined;
  term: string | null | undefined;
}) {
  if (!term || !text) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = term.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    const at = lower.indexOf(needle, i);
    if (at === -1) {
      parts.push(text.slice(i));
      break;
    }
    if (at > i) parts.push(text.slice(i, at));
    parts.push(
      <mark key={at} className="bg-primary/20 rounded-sm">
        {text.slice(at, at + term.length)}
      </mark>,
    );
    i = at + term.length;
  }
  return <>{parts}</>;
}

function Album({ album, selectionMode, isSelected, onToggleSelect, searchTerm }: Props) {
  const data = useFragment(AlbumFragment, album);
  useEnqueueTask(data.id, "ALBUM_PARSE", data.status);

  const image = data.images.nodes[0];
  const docPath = generateDocPath({ url: data.url })!;

  if (data.albumStatus === "IMPORTED") {
    return (
      <Card className="overflow-hidden h-full">
        <div className="p-3">
          <div className="text-sm font-medium line-clamp-2">{data.url}</div>
        </div>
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
          <span
            className="absolute top-2 left-2"
            onClick={(e) => e.stopPropagation()}
          >
            <Checkbox
              options={[
                {
                  value: data.id,
                  label: (
                    <span className="sr-only">
                      select album {data.title ?? data.id}
                    </span>
                  ),
                },
              ]}
              value={isSelected ? [data.id] : []}
              onChange={(values) => {
                const now = values.includes(data.id);
                if (now !== !!isSelected) onToggleSelect?.(data.id);
              }}
            />
          </span>
        )}
        {!selectionMode && (
          <div className="absolute top-2 right-2">
            <FavoriteHeart albumId={data.id} title={data.title ?? data.pageTitle ?? data.url} />
          </div>
        )}
      </div>
      <div className="p-3 pb-0">
        <div className="text-sm font-medium line-clamp-2">
          <Highlight text={data.title || data.pageTitle} term={searchTerm} />
        </div>
      </div>
      <div className="p-3 pt-1 text-xs text-muted-foreground">
        <span>{data.count} p</span>
      </div>
      <div className="p-3 pt-0">
        <Timestamp time={data.pageDate} />
      </div>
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
