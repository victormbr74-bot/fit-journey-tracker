import { createFileRoute } from "@tanstack/react-router";
import SocialSectionPage from "@/pages/SocialSectionPage";

export const Route = createFileRoute("/friends")({
  component: () => (<SocialSectionPage section="friends" />),
});
