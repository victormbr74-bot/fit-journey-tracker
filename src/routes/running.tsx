import { createFileRoute } from "@tanstack/react-router";
import RunningPage from "@/pages/RunningPage";

export const Route = createFileRoute("/running")({
  component: RunningPage,
});
