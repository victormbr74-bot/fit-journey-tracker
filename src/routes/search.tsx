import { createFileRoute } from "@tanstack/react-router";
import SocialSectionPage from "@/pages/SocialSectionPage";

export const Route = createFileRoute("/search")({
  component: () => (<SocialSectionPage section="search" />),
});
