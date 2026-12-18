import type { MetadataRoute } from "next";

/** Regalo privado: ningún rastreador entra (además del meta `noindex`). */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
