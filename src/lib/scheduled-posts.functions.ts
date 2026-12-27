import { createServerFn } from "@tanstack/react-start";

/** Vorgeplante Beiträge, die schon erschienen sind (für Blog, Einzelseite und Admin). */
export const getPublishedScheduledPosts = createServerFn({ method: "GET" }).handler(async () => {
  const { loadPublishedScheduledPosts } = await import("./scheduled-posts.server");
  return loadPublishedScheduledPosts();
});
