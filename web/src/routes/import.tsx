import { createFileRoute } from "@tanstack/react-router";
import ImportPage from "@/components/BulkImport";

export const Route = createFileRoute("/import")({
  component: ImportPage,
});
