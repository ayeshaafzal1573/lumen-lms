import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await prisma.course.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } });
  return [
    { url: siteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: siteUrl("/courses"), changeFrequency: "daily", priority: 0.9 },
    ...courses.map((c) => ({ url: siteUrl(`/courses/${c.slug}`), lastModified: c.updatedAt, priority: 0.8 })),
  ];
}
