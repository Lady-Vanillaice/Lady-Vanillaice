import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.kurzfristig;

export const Route = createFileRoute("/kurzfristige-domina-termine")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
