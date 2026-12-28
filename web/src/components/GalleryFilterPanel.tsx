import { graphql, useLazyLoadQuery } from "react-relay";
import { X } from "@/lib/icons";
import { Button, Input } from "@animal-island/react";
import type { GalleryFilterPanelTagsQuery as GalleryFilterPanelTagsQueryType } from "./__generated__/GalleryFilterPanelTagsQuery.graphql";
import { EMPTY_GALLERY_FILTERS, type GalleryFilters } from "./galleryFilters";

const GalleryFilterPanelTagsQuery = graphql`
  query GalleryFilterPanelTagsQuery {
    tags {
      id
      name
      albumCount
    }
  }
`;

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
  const data = useLazyLoadQuery<GalleryFilterPanelTagsQueryType>(
    GalleryFilterPanelTagsQuery,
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
          type={filters.status === null ? "primary" : "text"}
          size="small"
          onClick={() => onChange({ ...filters, status: null })}
        >
          All
        </Button>
        {STATUS_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            type={filters.status === opt.value ? "primary" : "text"}
            size="small"
            onClick={() => onChange({ ...filters, status: opt.value })}
          >
            {opt.label}
          </Button>
        ))}
        <span className="flex-1" />
        <Button
          type="text"
          size="small"
          icon={<X />}
          onClick={() => onChange({ ...EMPTY_GALLERY_FILTERS })}
        >
          Clear all
        </Button>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground mr-1">Tags</span>
          {tags.map((tag) => (
            <Button
              key={tag.id}
              type={filters.tagIds.includes(tag.id) ? "primary" : "text"}
              size="small"
              onClick={() => toggleTag(tag.id)}
            >
              {tag.name}
              <span className="ml-1 tabular-nums opacity-70">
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
