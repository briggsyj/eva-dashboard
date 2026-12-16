import { getConfig, faviconKind } from "~/server/config.server";
import { DEFAULT_FAVICON_SVG, getFaviconFile } from "~/server/favicon.server";

const HEADERS = { "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" };

/** /favicon.svg is always the built-in icon; /favicon serves the file named by `favicon:` (or the built-in icon if it cannot be read). */
export async function loader({ request }: { request: Request }) {
  if (new URL(request.url).pathname === "/favicon") {
    let favicon: string | null = null;
    try {
      favicon = getConfig().favicon;
    } catch {
      // fall back to the built-in icon
    }
    const icon = favicon && faviconKind(favicon) === "file" ? await getFaviconFile(favicon) : null;
    if (icon) return new Response(icon.body, { headers: { ...HEADERS, "Content-Type": icon.type, "Cache-Control": "public, max-age=3600" } });
  }
  return new Response(DEFAULT_FAVICON_SVG, { headers: { ...HEADERS, "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
}
