import { redirect } from "react-router";
import { getConfig } from "~/server/config.server";

/** Browsers ask for /favicon.ico on their own; send them to the configured or built-in icon. */
export function loader() {
  let favicon: string | null = null;
  try {
    favicon = getConfig().favicon;
  } catch {
    // a broken services.yaml shows its own error page; the built-in icon is fine here
  }
  return redirect(favicon && !favicon.startsWith("data:") ? favicon : "/favicon.svg");
}
