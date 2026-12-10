import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.onlineDomina;

export const Route = createFileRoute("/online-domina")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
