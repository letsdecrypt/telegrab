import { createRootRoute, Outlet } from "@tanstack/react-router";
import { HeaderProvider } from "../contexts/HeaderContext";
import Header from "../components/Header";
import TaskCenter from "../components/TaskCenter";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <HeaderProvider>
      <Header />
      <Outlet />
      <TaskCenter />
    </HeaderProvider>
  );
}
