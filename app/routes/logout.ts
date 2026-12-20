import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import { clearCookie, safeNext } from "~/server/auth.server";

export const loader = () => redirect("/");

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  return redirect(safeNext(form.get("next")), { headers: { "Set-Cookie": clearCookie(request) } });
}
