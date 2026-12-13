import { createFileRoute } from "@tanstack/react-router";
import SearchPage from "@/components/AlbumSearch";

export const Route = createFileRoute("/search")({
  component: SearchPage,
});
