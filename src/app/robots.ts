import type { MetadataRoute } from "next";

/**
 * Bots que solo leen la página para la vista previa al compartir (pulido 1,
 * D-086). Twitterbot y facebookexternalhit respetan `robots.txt`: con
 * `Disallow: /` la tarjeta salía sin imagen. No indexan, y el `noindex` de la
 * meta y de `X-Robots-Tag` sigue en pie para todos.
 */
const PREVIEW_BOTS = [
  "Twitterbot",
  "facebookexternalhit",
  "WhatsApp",
  "TelegramBot",
  "Slackbot",
  "Discordbot",
  "LinkedInBot",
];

/** Regalo privado: ningún rastreador entra (además del meta `noindex`), salvo las vistas previas. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: PREVIEW_BOTS, allow: "/" },
      { userAgent: "*", disallow: "/" },
    ],
  };
}
