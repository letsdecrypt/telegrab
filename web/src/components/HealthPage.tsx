import { graphql, useLazyLoadQuery, useMutation } from "react-relay";
import { useState } from "react";
import type { HealthPageQuery as HealthPageQueryType } from "./__generated__/HealthPageQuery.graphql";
import type { HealthPageRepairMutation } from "./__generated__/HealthPageRepairMutation.graphql";
import { Button, Title } from "@animal-island/react";
import { parentClz } from "@/constants";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { toast } from "@/lib/notify";
import { AlertTriangle, CheckCircle2, RefreshCcw } from "@/lib/icons";

const HealthPageQuery = graphql`
  query HealthPageQuery {
    integrityReport {
      checkedAlbums
      missingImages
      corruptImages
      problemAlbums {
        id
        title
        missing
        corrupt
        unverified
        total
      }
    }
  }
`;

const HealthPageRepairMutation = graphql`
  mutation HealthPageRepairMutation($input: RepairAlbumInput!) {
    repairAlbumIntegrity(input: $input) {
      enqueuedTasks
      resetPics
    }
  }
`;

function HealthPage() {
  const [reportKey, setReportKey] = useState(0);
  const data = useLazyLoadQuery<HealthPageQueryType>(
    HealthPageQuery,
    {},
    { fetchPolicy: "store-and-network", fetchKey: reportKey },
  );
  const [commitRepair, isRepairing] =
    useMutation<HealthPageRepairMutation>(HealthPageRepairMutation);

  const report = data.integrityReport;
  const healthy = report.problemAlbums.length === 0;

  const repair = (albumId: string) => {
    commitRepair({
      variables: { input: { albumId } },
      onCompleted: (res) => {
        toast.success(
          `Enqueued ${res.repairAlbumIntegrity.enqueuedTasks} downloads (${res.repairAlbumIntegrity.resetPics} images reset)`,
        );
      },
      onError: (err) => {
        toast.error(err.message);
      },
    });
  };

  return (
    <main
      className={cn(parentClz, "overflow-visible")}
      style={{ minHeight: "calc(100vh - 48px)" }}
    >
      <div className="flex items-center justify-between pt-4">
        <div>
          <Title size="middle" variant="ribbon">Library Health</Title>
          <p className="text-xs text-muted-foreground mt-1">
            Missing = file absent · Corrupt = content hash mismatch · Unverified
            = no hash sidecar yet (downloaded before hashing)
          </p>
        </div>
        <Button
          type="default"
          size="small"
          icon={<RefreshCcw />}
          onClick={() => setReportKey((k) => k + 1)}
        >
          Rescan
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        {[
          ["Albums scanned", report.checkedAlbums],
          ["Problem albums", report.problemAlbums.length],
          ["Missing images", report.missingImages],
          ["Corrupt images", report.corruptImages],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border p-3">
            <p className="text-2xl font-bold tabular-nums">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        {healthy ? (
          <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-5 w-5" />
            <p className="text-sm">
              All checked albums are healthy (no missing or corrupt images).
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {report.problemAlbums.map((album) => (
              <div
                key={album.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/album/$id"
                    params={{ id: album.id }}
                    className="text-sm font-medium hover:underline line-clamp-1"
                  >
                    {album.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {album.missing} missing · {album.corrupt} corrupt ·{" "}
                    {album.unverified} unverified of {album.total}
                  </p>
                </div>
                <Button
                  size="small"
                  type="default"
                  loading={isRepairing}
                  disabled={isRepairing}
                  onClick={() => repair(album.id)}
                >
                  Repair
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default HealthPage;
