import { createFileRoute } from "@tanstack/react-router";
import Gallery from "../components/Gallery.tsx";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
      <Gallery />
  );
}
