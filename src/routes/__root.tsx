import { createRootRoute, Outlet } from "@tanstack/react-router";
import TaskCenter from "../components/TaskCenter.tsx";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <>
      <TaskCenter />
      <Outlet />
    </>
  );
}
