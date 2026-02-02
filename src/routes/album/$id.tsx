import { createFileRoute } from "@tanstack/react-router";
import AlbumBrowse from "../../components/AlbumBrowse.tsx";

export const Route = createFileRoute("/album/$id")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();

  return <AlbumBrowse id={id} />;
}
