import { getConfig } from "~/server/config.server";
import { getTouchIcon } from "~/server/favicon.server";

/** Home-screen icon: the configured favicon as a PNG (SVG converted), or the built-in icon. */
export async function loader() {
  let favicon: string | null = null;
  try {
    favicon = getConfig().favicon;
  } catch {
    // fall back to the built-in icon
  }
  const { icon, fallback } = await getTouchIcon(favicon);
  return new Response(icon.body, {
    headers: { "Content-Type": icon.type, "Cache-Control": fallback ? "no-store" : "public, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}
