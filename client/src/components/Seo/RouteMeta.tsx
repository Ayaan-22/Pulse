import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";

interface RouteSeoConfig {
  title: string;
  description: string;
  robots: string;
  canonicalPath?: string;
}

const DEFAULT_DESCRIPTION =
  "Stay connected with Pulse through direct and group chats, voice and video calls, shared media, and tools to keep your conversations organized.";

const ROUTE_META: Record<string, RouteSeoConfig> = {
  "/": {
    title: "Pulse | Direct and Group Messaging, Voice and Video Calls",
    description: DEFAULT_DESCRIPTION,
    robots: "index,follow,max-image-preview:large",
    canonicalPath: "/",
  },
  "/login": {
    title: "Sign in | Pulse",
    description:
      "Sign in to Pulse to access your direct and group chats, voice and video calls, and shared media.",
    robots: "index,follow",
    canonicalPath: "/",
  },
  "/signup": {
    title: "Create Account | Pulse",
    description:
      "Create a Pulse account to start direct and group chats, voice and video calls, and shared media.",
    robots: "index,follow",
    canonicalPath: "/signup",
  },
  "/auth/callback": {
    title: "Signing in… | Pulse",
    description: DEFAULT_DESCRIPTION,
    robots: "noindex,nofollow",
  },
  "/admin": {
    title: "Admin Dashboard | Pulse",
    description: DEFAULT_DESCRIPTION,
    robots: "noindex,nofollow",
  },
  "/profile": {
    title: "Profile | Pulse",
    description: DEFAULT_DESCRIPTION,
    robots: "noindex,nofollow",
  },
};

function resolveRouteMeta(pathname: string): RouteSeoConfig {
  if (pathname.startsWith("/profile")) {
    return ROUTE_META["/profile"];
  }
  return ROUTE_META[pathname] ?? ROUTE_META["/"];
}

function setMetaTag(attr: "name" | "property", key: string, content: string) {
  const el = document.querySelector(`meta[${attr}="${key}"]`);
  if (el) {
    el.setAttribute("content", content);
  }
}

/**
 * Keeps document title, description, robots directives, and canonical URL
 * aligned with the active client-side route.
 */
export function RouteMeta() {
  const { pathname } = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    const meta = resolveRouteMeta(pathname);

    if (!(pathname === "/" && isAuthenticated)) {
      document.title = meta.title;
    }

    setMetaTag("name", "description", meta.description);
    setMetaTag("name", "robots", meta.robots);
    setMetaTag("property", "og:title", meta.title);
    setMetaTag("property", "og:description", meta.description);

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && meta.canonicalPath) {
      const currentHref = canonical.getAttribute("href");
      if (currentHref) {
        try {
          const origin = new URL(currentHref).origin;
          const nextUrl = `${origin}${meta.canonicalPath}`;
          canonical.setAttribute("href", nextUrl);
          setMetaTag("property", "og:url", nextUrl);
        } catch {
          // Ignore malformed canonical URL
        }
      }
    }
  }, [pathname, isAuthenticated]);

  return null;
}
