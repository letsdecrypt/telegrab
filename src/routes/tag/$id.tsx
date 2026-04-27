import { createFileRoute } from "@tanstack/react-router";
import TagAlbums from "../../components/TagAlbums";

export const Route = createFileRoute("/tag/$id")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();

  return <TagAlbums tagId={id} />;
}
