export interface SeoBuildOptions {
  siteUrl?: string;
  googleSiteVerification?: string;
}

const DEFAULT_TITLE = "Pulse | Direct and Group Messaging, Voice and Video Calls";
const DEFAULT_DESCRIPTION =
  "Stay connected with Pulse through direct and group chats, voice and video calls, shared media, and tools to keep your conversations organized.";
const OG_IMAGE_ALT = "Pulse messaging, group chats, and voice and video calls";

/**
 * Normalizes a site URL or hostname from environment variables into an origin
 * with no trailing slash. Returns an empty string when unset or invalid.
 */
export function normalizeSiteUrl(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) return "";

  const withProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.origin;
  } catch {
    return "";
  }
}

/**
 * Resolves the canonical public site URL from Vite or hosting environment
 * variables without hardcoding any deployment domain in source control.
 */
export function resolveSiteUrl(env: Record<string, string | undefined>): string {
  const candidates = [
    env.VITE_SITE_URL,
    env.RENDER_EXTERNAL_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL,
    env.URL,
  ];
  for (const candidate of candidates) {
    const normalized = normalizeSiteUrl(candidate);
    if (normalized) return normalized;
  }
  return "";
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function buildStructuredData(siteUrl: string): string {
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebSite",
      ...(siteUrl ? { "@id": `${siteUrl}/#website`, url: `${siteUrl}/` } : {}),
      name: "Pulse",
      inLanguage: "en",
      description:
        "Browser-based messaging for direct and group conversations, calls, and shared media.",
    },
    {
      "@type": "SoftwareApplication",
      ...(siteUrl
        ? {
            "@id": `${siteUrl}/#application`,
            url: `${siteUrl}/`,
            image: `${siteUrl}/og-image.png`,
          }
        : {}),
      name: "Pulse",
      applicationCategory: "CommunicationApplication",
      operatingSystem: "Web browser",
      description:
        "A browser-based messaging app for direct and group conversations, voice and video calls, and shared media.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
    {
      "@type": "SoftwareSourceCode",
      ...(siteUrl ? { "@id": `${siteUrl}/#source` } : {}),
      name: "Pulse source code",
      codeRepository: "https://github.com/Ayaan-22/Pulse",
      programmingLanguage: ["TypeScript", "JavaScript"],
      runtimePlatform: "Web browser",
    },
  ];

  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  });
}

export function buildSeoHeadTags({ siteUrl = "", googleSiteVerification = "" }: SeoBuildOptions): string {
  const normalizedUrl = normalizeSiteUrl(siteUrl);
  const imageUrl = normalizedUrl ? `${normalizedUrl}/og-image.png` : "/og-image.png";
  const escapedImageUrl = escapeHtmlAttr(imageUrl);
  const escapedTitle = escapeHtmlAttr(DEFAULT_TITLE);
  const escapedDescription = escapeHtmlAttr(DEFAULT_DESCRIPTION);
  const escapedAlt = escapeHtmlAttr(OG_IMAGE_ALT);

  const lines: string[] = [];

  if (normalizedUrl) {
    lines.push(`<link rel="canonical" href="${escapeHtmlAttr(`${normalizedUrl}/`)}" />`);
  }
  if (googleSiteVerification.trim()) {
    lines.push(
      `<meta name="google-site-verification" content="${escapeHtmlAttr(googleSiteVerification.trim())}" />`,
    );
  }

  lines.push(
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Pulse" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${escapedTitle}" />`,
    `<meta property="og:description" content="${escapedDescription}" />`,
  );

  if (normalizedUrl) {
    lines.push(`<meta property="og:url" content="${escapeHtmlAttr(`${normalizedUrl}/`)}" />`);
  }

  lines.push(
    `<meta property="og:image" content="${escapedImageUrl}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapedAlt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapedTitle}" />`,
    `<meta name="twitter:description" content="${escapedDescription}" />`,
    `<meta name="twitter:image" content="${escapedImageUrl}" />`,
    `<meta name="twitter:image:alt" content="${escapedAlt}" />`,
    `<script type="application/ld+json">${buildStructuredData(normalizedUrl)}</script>`,
  );

  return lines.map((line) => `    ${line}`).join("\n");
}

export function injectSeoTags(html: string, options: SeoBuildOptions): string {
  const placeholder = "<!--SEO_HEAD_TAGS-->";
  if (!html.includes(placeholder)) return html;
  return html.replace(placeholder, buildSeoHeadTags(options));
}

export function buildRobotsTxt(siteUrl = ""): string {
  const normalizedUrl = normalizeSiteUrl(siteUrl);
  const lines = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /auth/",
    "Disallow: /admin",
    "Disallow: /profile",
  ];
  if (normalizedUrl) {
    lines.push("", `Sitemap: ${normalizedUrl}/sitemap.xml`);
  }
  return `${lines.join("\n")}\n`;
}

export function buildSitemapXml(siteUrl = ""): string | null {
  const normalizedUrl = normalizeSiteUrl(siteUrl);
  if (!normalizedUrl) return null;

  const urls = [
    { loc: `${normalizedUrl}/`, changefreq: "weekly", priority: "1.0" },
    { loc: `${normalizedUrl}/signup`, changefreq: "monthly", priority: "0.6" },
  ];

  const entries = urls
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeHtmlAttr(entry.loc)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
