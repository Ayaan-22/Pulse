const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export function getAvatarUrl(url: string | undefined): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  // /uploads/* are served by API at /api/uploads
  if (url.startsWith("/uploads")) return getUploadUrl(url)!;
  const base = API_BASE.replace(/\/api\/?$/, "");
  return base + (url.startsWith("/") ? url : "/" + url);
}

/** Use for /uploads/* media (image, video, audio, file). Served at /uploads/ at app root. */
export function getUploadUrl(url: string | undefined): string {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  const base = url.startsWith("/uploads") ? API_BASE.replace(/\/api\/?$/, "") : API_BASE;
  return base + (url.startsWith("/") ? url : "/" + url);
}
