import { createFileRoute } from "@tanstack/react-router";
import { AlbumSearch } from "../components/AlbumSearch";

export const Route = createFileRoute("/search")({
  component: RouteComponent,
});

function RouteComponent() {
  return <AlbumSearch />;
}
