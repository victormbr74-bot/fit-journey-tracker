import { createFileRoute } from "@tanstack/react-router";
import DietPage from "@/pages/DietPage";

export const Route = createFileRoute("/diet")({
  component: DietPage,
});
