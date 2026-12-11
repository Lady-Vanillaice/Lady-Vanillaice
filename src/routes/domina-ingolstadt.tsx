import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.ingolstadt;

export const Route = createFileRoute("/domina-ingolstadt")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
