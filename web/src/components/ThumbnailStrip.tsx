import { useFragment } from "react-relay";
import { useEffect, useRef } from "react";
import type { AlbumImageFragment$key } from "./__generated__/AlbumImageFragment.graphql";
import { generatePicUrl } from "@/utils";
import { cn } from "@/lib/utils";
import { AlbumImageFragment } from "@/graphql/fragments";

type Edge = { node: AlbumImageFragment$key | null };

type Props = {
  edges: ReadonlyArray<Edge>;
  docPath: string;
  currentIndex: number;
  onSelect: (index: number) => void;
};

function Thumb({
  image,
  docPath,
  active,
  index,
  onSelect,
}: {
  image: AlbumImageFragment$key;
  docPath: string;
  active: boolean;
  index: number;
  onSelect: (index: number) => void;
}) {
  const data = useFragment(AlbumImageFragment, image);
  if (data.status === 0) {
    return (
      <div
        className="h-14 w-10 shrink-0 rounded bg-muted border"
        title={`Page ${index + 1}`}
      />
    );
  }
  const localPic = generatePicUrl({ url: data.url, seq: data.seq }, 1);
  return (
    <button
      className={cn(
        "h-14 shrink-0 rounded overflow-hidden border transition-all",
        active
          ? "border-primary ring-2 ring-primary"
          : "border-transparent opacity-70 hover:opacity-100",
      )}
      onClick={() => onSelect(index)}
      title={`Page ${index + 1}`}
    >
      <img
        src={`/resource/pic/${docPath}/${localPic.seq}.${localPic.ext}`}
        alt={`Page ${index + 1}`}
        loading="lazy"
        className="h-full w-auto object-cover"
      />
    </button>
  );
}

/**
 * Bottom thumbnail navigation strip for the reader. Scrolls the active
 * thumbnail into view and reports page selection to the parent.
 */
export function ThumbnailStrip({ edges, docPath, currentIndex, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-thumb-index="${currentIndex}"]`);
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [currentIndex]);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 backdrop-blur-sm">
      <div
        ref={containerRef}
        className="flex gap-1.5 overflow-x-auto px-3 py-2"
      >
        {edges.map((edge, index) => {
          const node = edge.node;
          if (!node) {
            return <div key={`thumb-placeholder-${index}`} className="h-14 w-10 shrink-0 rounded bg-muted" />;
          }
          return (
            <div key={index} data-thumb-index={index} className="shrink-0">
              <Thumb
                image={node}
                docPath={docPath}
                active={index === currentIndex}
                index={index}
                onSelect={onSelect}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ThumbnailStrip;
