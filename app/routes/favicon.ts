import { DEFAULT_FAVICON_SVG } from "~/server/favicon.server";

/** The built-in icon. A `favicon:` in services.yaml is linked directly instead (see root.tsx). */
export function loader() {
  return new Response(DEFAULT_FAVICON_SVG, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}
