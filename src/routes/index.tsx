import { createFileRoute } from "@tanstack/react-router";
import TaskCenter from "../components/TaskCenter.tsx";
import Gallery from "../components/Gallery.tsx";
import Header from "../components/Header.tsx";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <>
      <TaskCenter />
      <Header />
      <Gallery />
    </>
  );
}
