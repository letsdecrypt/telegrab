import { createFileRoute } from "@tanstack/react-router";
import AdminAlbums from "@/components/AdminAlbums";

export const Route = createFileRoute("/admin/albums")({
  component: AdminAlbums,
});
