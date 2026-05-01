import { Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import TagsManagement from "@/components/TagsManagement";
import { TagsManagementSkeleton } from "@/components/SkeletonFallbacks";

export const Route = createFileRoute("/tags")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<TagsManagementSkeleton />}>
      <TagsManagement />
    </Suspense>
  );
}
