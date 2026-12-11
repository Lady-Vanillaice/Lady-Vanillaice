import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.schweiz;

export const Route = createFileRoute("/domina-schweiz")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
