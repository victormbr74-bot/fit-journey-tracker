import { createFileRoute } from "@tanstack/react-router";
import SocialSectionPage from "@/pages/SocialSectionPage";

export const Route = createFileRoute("/clans")({
  component: () => (<SocialSectionPage section="clans" />),
});
