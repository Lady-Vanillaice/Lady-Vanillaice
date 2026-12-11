import { createFileRoute } from "@tanstack/react-router";
import { SeoLandingPage } from "../components/site/SeoLandingPage";
import { seoLandingHead, seoLandingPages } from "@/lib/seo-landing-pages";

const page = seoLandingPages.onlineErziehung;

export const Route = createFileRoute("/online-erziehung")({
  head: () => seoLandingHead(page),
  component: () => <SeoLandingPage page={page} />,
});
