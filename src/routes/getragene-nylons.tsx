import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.waesche;

export const Route = createFileRoute("/getragene-nylons")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
