import { getConfig } from "~/server/config.server";
import { getSystem } from "~/server/glances.server";
import type { SystemPayload } from "~/lib/types";

export async function loader() {
  const body: SystemPayload = await getSystem(getConfig().hosts);
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
