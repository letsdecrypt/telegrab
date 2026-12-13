import { Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Gallery from "../components/Gallery";
import { GallerySkeleton } from "../components/SkeletonFallbacks";

export const Route = createFileRoute("/")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<GallerySkeleton />}>
      <Gallery />
    </Suspense>
  );
}
