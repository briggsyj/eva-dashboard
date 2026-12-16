import { redirect } from "react-router";
import { faviconKind, getConfig } from "~/server/config.server";

/** Browsers ask for /favicon.ico on their own; send them to the configured or built-in icon. */
export function loader() {
  let favicon: string | null = null;
  try {
    favicon = getConfig().favicon;
  } catch {
    // a broken services.yaml shows its own error page; the built-in icon is fine here
  }
  const kind = favicon ? faviconKind(favicon) : null;
  return redirect(kind === "url" ? favicon! : kind === "file" ? "/favicon" : "/favicon.svg");
}
