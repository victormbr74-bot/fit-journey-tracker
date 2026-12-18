import { createFileRoute } from "@tanstack/react-router";
import { Navigate } from "@/lib/router-compat";

export const Route = createFileRoute("/social")({
  component: () => (<Navigate to="/friends" replace />),
});
