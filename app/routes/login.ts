import { redirect } from "react-router";
import type { Route } from "./+types/login";
import { attemptLogin, safeNext, sessionCookie } from "~/server/auth.server";

/** POST only (the log-in panel is a plain form, so it works without scripts). */
export const loader = () => redirect("/");

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const next = safeNext(form.get("next"));
  const result = attemptLogin(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
  if (result === "ok") return redirect(next, { headers: { "Set-Cookie": sessionCookie(request) } });
  const u = new URL(next, "http://x");
  u.searchParams.set("login", result);
  return redirect(u.pathname + u.search);
}
