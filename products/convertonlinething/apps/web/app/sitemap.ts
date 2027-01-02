import type { MetadataRoute } from "next";
import { TOOLS } from "@convertonlinething/tool-catalog";
import { PRODUCT_URL, buildCanonicalUrl } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = "2027-01-02";

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: PRODUCT_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: buildCanonicalUrl("/tools"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];

  // Include only live, canonical, indexable tools to protect crawl budget
  // and avoid indexing under-development pages as thin content.
  const toolEntries: MetadataRoute.Sitemap = TOOLS.filter(
    (tool) =>
      tool.status === "available" &&
      tool.route.startsWith("/tools/") &&
      !tool.route.includes("#"),
  ).map((tool) => ({
    url: buildCanonicalUrl(tool.route),
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticEntries, ...toolEntries];
}
