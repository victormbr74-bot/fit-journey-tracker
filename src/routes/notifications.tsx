import { createFileRoute } from "@tanstack/react-router";
import SocialSectionPage from "@/pages/SocialSectionPage";

export const Route = createFileRoute("/notifications")({
  component: () => (<SocialSectionPage section="notifications" />),
});
