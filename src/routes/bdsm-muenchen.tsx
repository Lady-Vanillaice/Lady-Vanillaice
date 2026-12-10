import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.bdsmMuenchen;

export const Route = createFileRoute("/bdsm-muenchen")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
