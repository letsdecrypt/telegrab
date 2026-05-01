import { Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import AlbumBrowse from "../../components/AlbumBrowse";
import { AlbumSkeleton } from "../../components/SkeletonFallbacks";

export const Route = createFileRoute("/album/$id")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();

  return (
    <Suspense fallback={<AlbumSkeleton />}>
      <AlbumBrowse id={id} />
    </Suspense>
  );
}
