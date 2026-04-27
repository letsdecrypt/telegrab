import { createFileRoute } from "@tanstack/react-router";
import TagsManagement from "@/components/TagsManagement";

export const Route = createFileRoute("/tags")({
  component: RouteComponent,
});

function RouteComponent() {
  return <TagsManagement />;
}
