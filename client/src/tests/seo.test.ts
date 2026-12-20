import { describe, expect, it } from "vitest";
import {
  buildRobotsTxt,
  buildSeoHeadTags,
  buildSitemapXml,
  injectSeoTags,
  normalizeSiteUrl,
  resolveSiteUrl,
} from "../../seo";

describe("SEO build helpers", () => {
  it("normalizes origins and rejects invalid URLs", () => {
    expect(normalizeSiteUrl("https://pulse.example.com/")).toBe("https://pulse.example.com");
    expect(normalizeSiteUrl("pulse.example.com/app")).toBe("https://pulse.example.com");
    expect(normalizeSiteUrl("ftp://pulse.example.com")).toBe("");
    expect(normalizeSiteUrl("")).toBe("");
    expect(normalizeSiteUrl(undefined)).toBe("");
  });

  it("resolves site URL from Vite or hosting env vars in priority order", () => {
    expect(
      resolveSiteUrl({
        VITE_SITE_URL: "https://custom.example.com/",
        VERCEL_URL: "preview.vercel.app",
      }),
    ).toBe("https://custom.example.com");

    expect(
      resolveSiteUrl({
        VERCEL_PROJECT_PRODUCTION_URL: "app.example.com",
        VERCEL_URL: "preview.vercel.app",
      }),
    ).toBe("https://app.example.com");

    expect(resolveSiteUrl({})).toBe("");
  });

  it("injects canonical, og:url, and absolute image URLs when siteUrl is configured", () => {
    const html = "<html><head>\n<!--SEO_HEAD_TAGS-->\n</head></html>";
    const result = injectSeoTags(html, {
      siteUrl: "https://pulse.example.com/",
      googleSiteVerification: "verify-token",
    });

    expect(result).toContain('<link rel="canonical" href="https://pulse.example.com/" />');
    expect(result).toContain('<meta property="og:url" content="https://pulse.example.com/" />');
    expect(result).toContain(
      '<meta property="og:image" content="https://pulse.example.com/og-image.png" />',
    );
    expect(result).toContain(
      '<meta name="twitter:image" content="https://pulse.example.com/og-image.png" />',
    );
    expect(result).toContain('<meta name="google-site-verification" content="verify-token" />');
    expect(result).toContain('"@type":"SoftwareApplication"');
  });

  it("omits canonical and og:url when siteUrl is unset", () => {
    const tags = buildSeoHeadTags({ siteUrl: "", googleSiteVerification: "" });
    expect(tags).not.toContain('rel="canonical"');
    expect(tags).not.toContain('property="og:url"');
    expect(tags).not.toContain("google-site-verification");
    expect(tags).toContain('<meta property="og:image" content="/og-image.png" />');
  });

  it("generates robots.txt with disallow rules and conditional Sitemap", () => {
    const withoutUrl = buildRobotsTxt("");
    expect(withoutUrl).toContain("Disallow: /api/");
    expect(withoutUrl).toContain("Disallow: /auth/");
    expect(withoutUrl).toContain("Disallow: /admin");
    expect(withoutUrl).toContain("Disallow: /profile");
    expect(withoutUrl).not.toContain("Sitemap:");

    const withUrl = buildRobotsTxt("https://pulse.example.com/");
    expect(withUrl).toContain("Sitemap: https://pulse.example.com/sitemap.xml");
  });

  it("generates sitemap.xml only when siteUrl is set", () => {
    expect(buildSitemapXml("")).toBeNull();

    const xml = buildSitemapXml("https://pulse.example.com/");
    expect(xml).toContain("<loc>https://pulse.example.com/</loc>");
    expect(xml).toContain("<loc>https://pulse.example.com/signup</loc>");
  });
});
