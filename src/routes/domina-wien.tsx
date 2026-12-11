import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.wien;

export const Route = createFileRoute("/domina-wien")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
