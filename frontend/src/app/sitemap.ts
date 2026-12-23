import type { MetadataRoute } from "next";
import { ACTIVE_TOOLS } from "@/config/tools";
import { IMAGE_TOOLS } from "@/config/image-tools";
import { SITE_URL } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const toolSlugs = new Set<string>([...ACTIVE_TOOLS.map((t) => t.slug), ...IMAGE_TOOLS.map((t) => t.slug)]);

  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...["privacy", "terms", "security", "data-deletion"].map((p) => ({
      url: `${SITE_URL}/${p}`, lastModified: now, changeFrequency: "yearly" as const, priority: 0.3,
    })),
    ...["login", "signup"].map((p) => ({
      url: `${SITE_URL}/${p}`, lastModified: now, changeFrequency: "yearly" as const, priority: 0.4,
    })),
  ];

  const tools: MetadataRoute.Sitemap = [...toolSlugs].map((slug) => ({
    url: `${SITE_URL}/${slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8,
  }));

  return [...pages, ...tools];
}
