import { SITE } from "../lib/site.ts";
export default function robots() { return { rules: { userAgent: "*", allow: "/", disallow: ["/me", "/login", "/auth/", "/api/"] }, sitemap: `${SITE}/sitemap.xml` }; }
