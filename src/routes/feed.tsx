import { createFileRoute } from "@tanstack/react-router";
import SocialSectionPage from "@/pages/SocialSectionPage";

export const Route = createFileRoute("/feed")({
  component: () => (<SocialSectionPage section="feed" />),
});
