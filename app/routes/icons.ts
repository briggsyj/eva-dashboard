import type { Route } from "./+types/icons";
import { getConfig } from "~/server/config.server";
import { PLACEHOLDER, getRemoteIcon, isRemoteSet } from "~/server/icons.server";

const SAFE = {
  // A fetched SVG opened on its own must not be able to run script on this origin.
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
  "X-Content-Type-Options": "nosniff",
};

/** Serves a Dashboard Icons / selfh.st icon that services.yaml uses, fetched and cached by the server. */
export async function loader({ params }: Route.LoaderArgs) {
  const { set, name } = params;
  const src = `/icons/${set}/${name}`;
  if (!isRemoteSet(set) || !getConfig().services.some((s) => s.iconSrc === src)) {
    return new Response("not found", { status: 404, headers: SAFE });
  }
  const icon = await getRemoteIcon(set, name);
  const file = icon ?? PLACEHOLDER;
  return new Response(file.body, {
    headers: { ...SAFE, "Content-Type": file.type, "Cache-Control": icon ? "public, max-age=86400" : "no-store" },
  });
}
