import { createHmac, timingSafeEqual } from "node:crypto";
import type { DashboardConfig } from "~/server/config.server";
import type { MonitorView, ServiceView } from "~/lib/types";

/**
 * One admin account from the environment: ADMIN_USER (default "admin") and ADMIN_PASSWORD.
 * Without a password there is no login and nothing is hidden. This tidies the page for the household;
 * it is not hardening, and over plain HTTP the password is not encrypted.
 */
export const COOKIE = "eva-admin";
export const SESSION_MS = 30 * 24 * 3600 * 1000;

const user = () => process.env.ADMIN_USER?.trim() || "admin";
const password = () => process.env.ADMIN_PASSWORD ?? "";
export const adminEnabled = () => password().length > 0;

/** Signing key from the credentials, so changing either signs every browser out. */
const sign = (payload: string) => createHmac("sha256", `eva-admin\0${user()}\0${password()}`).update(payload).digest("base64url");

const same = (a: string, b: string) => {
  const x = createHmac("sha256", "cmp").update(a).digest();
  const y = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(x, y);
};

export function makeToken(now = Date.now()): string {
  const exp = String(now + SESSION_MS);
  return `${exp}.${sign(exp)}`;
}

export function tokenValid(token: string | undefined, now = Date.now()): boolean {
  if (!token || !adminEnabled()) return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  return same(mac, sign(exp));
}

const cookieOf = (header: string | null, name: string) => new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(header ?? "")?.[1];

/** True when the request carries a valid admin cookie. */
export const isAdmin = (request: Request) => tokenValid(cookieOf(request.headers.get("cookie"), COOKIE));

const secure = (request: Request) => new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";

export const sessionCookie = (request: Request) =>
  `${COOKIE}=${makeToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure(request) ? "; Secure" : ""}`;
export const clearCookie = (request: Request) => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(request) ? "; Secure" : ""}`;

// ---- throttle: after 8 failed attempts within a minute, logins wait (all clients together) ----
const WINDOW_MS = 60_000;
const MAX_FAILS = 8;
let fails: number[] = [];
export const resetThrottle = () => (fails = []);
export function throttled(now = Date.now()): boolean {
  fails = fails.filter((t) => now - t < WINDOW_MS);
  return fails.length >= MAX_FAILS;
}

/** "ok", "wrong" (credentials do not match) or "wait" (too many recent failures). */
export function attemptLogin(u: string, p: string, now = Date.now()): "ok" | "wrong" | "wait" {
  if (!adminEnabled()) return "wrong";
  if (throttled(now)) return "wait";
  const good = same(u, user()) && same(p, password());
  if (!good) return fails.push(now), "wrong";
  return "ok";
}

/** Only same-site paths, so a login form cannot bounce to another site. */
export const safeNext = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])/.test(v) ? v : "/");

// ---- what a visitor may see ----

/** Services the viewer may see: everything for the admin (or with no login), no internal ones otherwise. */
export const visibleServices = (services: ServiceView[], admin: boolean) => (admin || !adminEnabled() ? services : services.filter((s) => !s.internal));

/** Drops the monitors only hidden services use, so counts and lists cover what the viewer can see. */
export function visibleMonitors(cfg: Pick<DashboardConfig, "services" | "hosts" | "internet"> & { unlistedInternal?: boolean }, monitors: MonitorView[], admin: boolean): MonitorView[] {
  if (admin || !adminEnabled()) return monitors;
  const shown = new Set<string>();
  for (const s of cfg.services) if (!s.internal && s.monitor) shown.add(s.monitor);
  for (const h of cfg.hosts) if (h.monitor) shown.add(h.monitor);
  if (cfg.internet) shown.add(cfg.internet.monitor);
  const hidden = new Set(cfg.services.flatMap((s) => (s.internal && s.monitor && !shown.has(s.monitor) ? [s.monitor] : [])));
  // UNLISTED internal: keep only monitors something on the page uses (the rest would land under UNLISTED)
  const unlisted = (m: MonitorView) => cfg.unlistedInternal && !shown.has(m.ref) && !hidden.has(m.ref) && !m.ref.startsWith("check:");
  return monitors.filter((m) => !hidden.has(m.ref) && !unlisted(m));
}

export const adminState = (request: Request) => ({ enabled: adminEnabled(), loggedIn: adminEnabled() && isAdmin(request) });
