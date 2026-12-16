import { getStatus } from "~/server/status.server";

/** Polled by the dashboard; always 200 so the page can tell "Kuma down" from "dashboard down". */
export async function loader() {
  return Response.json(await getStatus(), { headers: { "Cache-Control": "no-store" } });
}
