import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { buildRobotsTxt, buildSitemapXml, injectSeoTags, resolveSiteUrl } from "./seo";

const DEFAULT_GOOGLE_SITE_VERIFICATION = "tURUhJ9GwdnVTQJ9VzVkCFmjkxikQy5BuluRgfnnAP0";

function seoPlugin(siteUrl: string, googleSiteVerification: string): Plugin {
  return {
    name: "pulse-seo",
    transformIndexHtml(html) {
      return injectSeoTags(html, { siteUrl, googleSiteVerification });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === "/robots.txt") {
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(buildRobotsTxt(siteUrl));
          return;
        }
        if (req.url === "/sitemap.xml") {
          const sitemap = buildSitemapXml(siteUrl);
          if (!sitemap) {
            res.statusCode = 404;
            res.end();
            return;
          }
          res.setHeader("Content-Type", "application/xml; charset=utf-8");
          res.end(sitemap);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: buildRobotsTxt(siteUrl),
      });
      const sitemap = buildSitemapXml(siteUrl);
      if (sitemap) {
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: sitemap,
        });
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const siteUrl = resolveSiteUrl(env);
  const googleSiteVerification =
    env.VITE_GOOGLE_SITE_VERIFICATION ?? DEFAULT_GOOGLE_SITE_VERIFICATION;
  const target =
    env.PULSE_API_TARGET ||
    (mode === "standalone" ? "http://localhost:3204" : "http://localhost:3000");
  return {
    plugins: [react(), seoPlugin(siteUrl, googleSiteVerification)],
    server: {
      proxy: {
        "/api": { target, changeOrigin: true },
        "/socket.io": { target, ws: true },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
