import { createFileRoute } from "@tanstack/react-router";
import TagsPage from "@/components/TagsManagement";

export const Route = createFileRoute("/tags")({
  component: TagsPage,
});
