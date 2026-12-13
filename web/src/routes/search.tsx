import { Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlbumSearch } from "../components/AlbumSearch";
import { SearchSkeleton } from "../components/SkeletonFallbacks";

export const Route = createFileRoute("/search")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <AlbumSearch />
    </Suspense>
  );
}
