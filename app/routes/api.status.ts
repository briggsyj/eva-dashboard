import { configStatus } from "~/server/config.server";
import { getStatus } from "~/server/status.server";

/**
 * Polled by the dashboard; always 200 so the page can tell "Kuma down" from "dashboard down".
 * X-Config-Version tells an open page that services.yaml was reloaded; X-Config-Error carries the
 * problem in the file on disk (URI-encoded) while the last good config is still in use.
 */
export async function loader() {
  const body = await getStatus();
  const cfg = configStatus();
  const headers: Record<string, string> = { "Cache-Control": "no-store", "X-Config-Version": String(cfg.version) };
  if (cfg.error) headers["X-Config-Error"] = encodeURIComponent(cfg.error);
  return Response.json(body, { headers });
}
