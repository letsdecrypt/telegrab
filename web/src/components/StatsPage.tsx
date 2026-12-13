import { graphql, useLazyLoadQuery } from "react-relay";
import type { ReactNode } from "react";
import type { StatsPageQuery as StatsPageQueryType } from "./__generated__/StatsPageQuery.graphql";
import { Card, CardContent } from "@/components/ui/card";
import { parentClz } from "@/constants";
import { cn } from "@/lib/utils";
import { AlertTriangle, BookOpen, Boxes, HardDrive, Image, Tag } from "lucide-react";

const StatsPageQuery = graphql`
  query StatsPageQuery {
    stats {
      albumCount
      imageCount
      tagCount
      cbzCount
      failedTaskCount
      picBytes
      cbzBytes
      storageBytes
    }
    tags {
      name
      albumCount
    }
  }
`;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

function Kpi({
  icon,
  label,
  value,
  warn,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={cn("rounded-lg bg-muted p-2", warn && "text-destructive")}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-tight tabular-nums">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function BarRow({ label, value, max, hint }: { label: string; value: number; max: number; hint: string }) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums text-xs shrink-0">{hint}</span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary/70" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function StatsPage() {
  const data = useLazyLoadQuery<StatsPageQueryType>(StatsPageQuery, {});
  const { stats, tags } = data;

  const topTags = [...tags].sort((a, b) => b.albumCount - a.albumCount).slice(0, 10);
  const maxTagCount = topTags[0]?.albumCount ?? 0;
  const picPct = stats.storageBytes > 0 ? (stats.picBytes / stats.storageBytes) * 100 : 0;

  return (
    <main
      className={cn(parentClz, "overflow-visible")}
      style={{ minHeight: `calc(100vh - 48px)` }}
    >
      <h2 className="text-lg font-semibold pt-4">Library Stats</h2>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-3">
        <Kpi icon={<BookOpen className="h-5 w-5" />} label="Albums" value={String(stats.albumCount)} />
        <Kpi icon={<Image className="h-5 w-5" />} label="Images" value={String(stats.imageCount)} />
        <Kpi icon={<Tag className="h-5 w-5" />} label="Tags" value={String(stats.tagCount)} />
        <Kpi icon={<Boxes className="h-5 w-5" />} label="CBZ" value={String(stats.cbzCount)} />
        <Kpi
          icon={<HardDrive className="h-5 w-5" />}
          label="Storage"
          value={formatBytes(stats.storageBytes)}
        />
        <Kpi
          icon={<AlertTriangle className="h-5 w-5" />}
          label="Failed tasks"
          value={String(stats.failedTaskCount)}
          warn={stats.failedTaskCount > 0}
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6 mt-8">
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground">
            Storage composition · {formatBytes(stats.storageBytes)}
          </h3>
          <div className="flex h-3 rounded-full overflow-hidden bg-muted">
            <div className="bg-primary/80" style={{ width: `${picPct}%` }} />
            <div className="bg-primary/30 flex-1" />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              Pictures {formatBytes(stats.picBytes)} ({Math.round(picPct)}%)
            </span>
            <span>
              CBZ {formatBytes(stats.cbzBytes)} ({100 - Math.round(picPct)}%)
            </span>
          </div>
          <p className="text-xs text-muted-foreground pt-2">
            {stats.albumCount > 0
              ? `≈ ${Math.round(stats.imageCount / stats.albumCount)} images per album`
              : "No albums yet"}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground">
            Top tags by album count
          </h3>
          {topTags.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tags yet</p>
          ) : (
            <div className="space-y-2.5">
              {topTags.map((tag) => (
                <BarRow
                  key={tag.name}
                  label={tag.name}
                  value={tag.albumCount}
                  max={maxTagCount}
                  hint={`${tag.albumCount}`}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default StatsPage;
