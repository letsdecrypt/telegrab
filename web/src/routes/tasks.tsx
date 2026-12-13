import { createFileRoute } from "@tanstack/react-router";
import TaskManagement from "@/components/TaskManagement";

export const Route = createFileRoute("/tasks")({
  component: TaskManagement,
});
