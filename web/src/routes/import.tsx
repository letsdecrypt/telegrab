import { createFileRoute } from "@tanstack/react-router";
import BulkImport from "@/components/BulkImport";

export const Route = createFileRoute("/import")({
  component: BulkImport,
});
