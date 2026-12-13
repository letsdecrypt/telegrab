import { createFileRoute } from "@tanstack/react-router";
import GalleryPage from "@/components/Gallery";

export const Route = createFileRoute("/")({
  component: GalleryPage,
});
