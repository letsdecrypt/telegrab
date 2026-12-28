import { Outlet } from "@tanstack/react-router";
import { HeaderProvider } from "@/contexts/HeaderContext";
import Header from "./Header";
import TaskCenter from "./TaskCenter";

export default function RootLayout() {
  return (
    <HeaderProvider>
      <Header />
      <Outlet />
      <TaskCenter />
    </HeaderProvider>
  );
}
