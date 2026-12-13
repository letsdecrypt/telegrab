import { createFileRoute } from "@tanstack/react-router";
import AlbumBrowsePage from "@/components/AlbumBrowse";

export const Route = createFileRoute("/album/$id")({
  component: AlbumBrowsePage,
});
