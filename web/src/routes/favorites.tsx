import { createFileRoute } from "@tanstack/react-router";
import FavoritesPage from "@/components/FavoritesPage";

export const Route = createFileRoute("/favorites")({
  component: FavoritesPage,
});
