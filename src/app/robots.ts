import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

// Signed-in areas are private; only the marketing site, catalog and certificates are crawlable.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/learn", "/teach", "/admin", "/calendar", "/timetable", "/notifications", "/profile", "/certificates", "/children", "/menu", "/my-courses", "/login", "/register"],
      },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  };
}
