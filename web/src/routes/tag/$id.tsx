import { Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import TagAlbums from "../../components/TagAlbums";
import { TagPageSkeleton } from "../../components/SkeletonFallbacks";

export const Route = createFileRoute("/tag/$id")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();

  return (
    <Suspense fallback={<TagPageSkeleton />}>
      <TagAlbums tagId={id} />
    </Suspense>
  );
}
