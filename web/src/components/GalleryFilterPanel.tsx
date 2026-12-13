import { graphql, useLazyLoadQuery } from "react-relay";
import type {
  GalleryFilterTagsQuery as GalleryFilterTagsQueryType,
} from "./__generated__/GalleryFilterTagsQuery.graphql";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export const GalleryFilterTagsQuery = graphql`
  query GalleryFilterTagsQuery {
    tags {
      id
      name
      albumCount
    }
  }
`;

export type GalleryFilters = {
  status: number | null;
  tagIds: string[];
  dateFrom: string | null;
  dateTo: string | null;
  minCount: number | null;
  maxCount: number | null;
};

export const EMPTY_GALLERY_FILTERS: GalleryFilters = {
  status: null,
  tagIds: [],
  dateFrom: null,
  dateTo: null,
  minCount: null,
  maxCount: null,
};

export function hasActiveFilters(f: GalleryFilters): boolean {
  return (
    f.status !== null ||
    f.tagIds.length > 0 ||
    f.dateFrom !== null ||
    f.dateTo !== null ||
    f.minCount !== null ||
    f.maxCount !== null
  );
}

const STATUS_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: "Imported" },
  { value: 1, label: "Processing" },
  { value: 2, label: "Complete" },
];

type Props = {
  filters: GalleryFilters;
  onChange: (next: GalleryFilters) => void;
};

export function GalleryFilterPanel({ filters, onChange }: Props) {
  const data = useLazyLoadQuery<GalleryFilterTagsQueryType>(
    GalleryFilterTagsQuery,
    {},
  );
  const tags = data.tags;

  const toggleTag = (id: string) => {
    const next = filters.tagIds.includes(id)
      ? filters.tagIds.filter((t) => t !== id)
      : [...filters.tagIds, id];
    onChange({ ...filters, tagIds: next });
  };

  const numValue = (v: number | null) => (v === null ? "" : String(v));
  const parseNum = (s: string): number | null => {
    if (s.trim() === "") return null;
    const n = Number(s);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  };

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground mr-1">Status</span>
        <Button
          variant={filters.status === null ? "secondary" : "ghost"}
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => onChange({ ...filters, status: null })}
        >
          All
        </Button>
        {STATUS_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            variant={filters.status === opt.value ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => onChange({ ...filters, status: opt.value })}
          >
            {opt.label}
          </Button>
        ))}
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => onChange({ ...EMPTY_GALLERY_FILTERS })}
        >
          <X className="h-3.5 w-3.5" />
          Clear all
        </Button>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground mr-1">Tags</span>
          {tags.map((tag) => (
            <Button
              key={tag.id}
              variant={filters.tagIds.includes(tag.id) ? "secondary" : "ghost"}
              size="sm"
              className={cn("h-7 px-2 text-xs")}
              onClick={() => toggleTag(tag.id)}
            >
              {tag.name}
              <span className="text-muted-foreground ml-1 tabular-nums">
                {tag.albumCount}
              </span>
            </Button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Pages</span>
        <Input
          type="number"
          min={0}
          placeholder="min"
          className="h-7 w-20 text-xs"
          value={numValue(filters.minCount)}
          onChange={(e) =>
            onChange({ ...filters, minCount: parseNum(e.target.value) })
          }
        />
        <span className="text-xs text-muted-foreground">–</span>
        <Input
          type="number"
          min={0}
          placeholder="max"
          className="h-7 w-20 text-xs"
          value={numValue(filters.maxCount)}
          onChange={(e) =>
            onChange({ ...filters, maxCount: parseNum(e.target.value) })
          }
        />
        <span className="text-xs text-muted-foreground ml-3">Published</span>
        <Input
          type="date"
          className="h-7 w-36 text-xs"
          value={filters.dateFrom ?? ""}
          onChange={(e) =>
            onChange({ ...filters, dateFrom: e.target.value || null })
          }
        />
        <span className="text-xs text-muted-foreground">–</span>
        <Input
          type="date"
          className="h-7 w-36 text-xs"
          value={filters.dateTo ?? ""}
          onChange={(e) =>
            onChange({ ...filters, dateTo: e.target.value || null })
          }
        />
      </div>
    </div>
  );
}

export default GalleryFilterPanel;
