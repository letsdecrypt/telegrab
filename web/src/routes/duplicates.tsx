import { createFileRoute } from "@tanstack/react-router";
import DuplicatesPage from "@/components/Duplicates";

export const Route = createFileRoute("/duplicates")({
  component: DuplicatesPage,
});
