import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.duoDomina;

export const Route = createFileRoute("/duo-domina-muenchen")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
