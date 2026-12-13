import { createFileRoute } from "@tanstack/react-router";
import TasksPage from "@/components/TaskManagement";

export const Route = createFileRoute("/tasks")({
  component: TasksPage,
});
