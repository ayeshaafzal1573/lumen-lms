/** Absolute site URL: NEXT_PUBLIC_SITE_URL, else Vercel's production domain, else localhost. */
export function siteUrl(path = "") {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const base = (process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, "");
  return `${base}${path}`;
}
