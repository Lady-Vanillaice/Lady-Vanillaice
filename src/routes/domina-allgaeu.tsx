import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.allgaeu;

export const Route = createFileRoute("/domina-allgaeu")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
