import { createFileRoute } from "@tanstack/react-router";
import TagAlbumsPage from "@/components/TagAlbums";

export const Route = createFileRoute("/tag/$id")({
  component: TagAlbumsPage,
});
