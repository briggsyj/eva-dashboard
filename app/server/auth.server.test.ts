import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminEnabled, attemptLogin, isAdmin, makeToken, resetThrottle, safeNext, sessionCookie, tokenValid, visibleMonitors, visibleServices } from "./auth.server";
import type { MonitorView, ServiceView } from "~/lib/types";

const env = { ...process.env };
beforeEach(() => {
  process.env.ADMIN_PASSWORD = "s3cret";
  delete process.env.ADMIN_USER;
  resetThrottle();
});
afterEach(() => void Object.assign(process.env, env));

const svc = (name: string, monitor: string | null, internal = false) => ({ name, monitor, internal }) as ServiceView;
const mon = (ref: string) => ({ ref, name: ref }) as MonitorView;
const req = (cookie?: string) => new Request("http://x/", { headers: cookie ? { cookie } : {} });

describe("Admin login (status-dashboard)", () => {
  it("No password: disabled, nothing hidden", () => {
    delete process.env.ADMIN_PASSWORD;
    expect(adminEnabled()).toBe(false);
    expect(visibleServices([svc("a", "a", true)], false)).toHaveLength(1);
    expect(visibleMonitors({ services: [svc("a", "a", true)], hosts: [], internet: null }, [mon("a")], false)).toHaveLength(1);
    expect(attemptLogin("admin", "")).toBe("wrong");
  });
  it("Right and wrong credentials; user defaults to admin", () => {
    expect(attemptLogin("admin", "s3cret")).toBe("ok");
    expect(attemptLogin("admin", "nope")).toBe("wrong");
    expect(attemptLogin("root", "s3cret")).toBe("wrong");
    process.env.ADMIN_USER = "john";
    expect(attemptLogin("john", "s3cret")).toBe("ok");
    expect(attemptLogin("admin", "s3cret")).toBe("wrong");
  });
  it("Throttles after repeated failures", () => {
    const t = 1_000_000;
    for (let i = 0; i < 8; i++) expect(attemptLogin("admin", "x", t + i)).toBe("wrong");
    expect(attemptLogin("admin", "s3cret", t + 10)).toBe("wait");
    expect(attemptLogin("admin", "s3cret", t + 61_000)).toBe("ok");
  });
  it("Cookie: valid, tampered, expired, and dead after a password change", () => {
    const tok = makeToken();
    expect(tokenValid(tok)).toBe(true);
    expect(tokenValid(tok.slice(0, -2) + "xx")).toBe(false);
    expect(tokenValid(makeToken(Date.now() - 31 * 24 * 3600 * 1000))).toBe(false);
    expect(isAdmin(req(`eva-admin=${tok}`))).toBe(true);
    expect(isAdmin(req())).toBe(false);
    process.env.ADMIN_PASSWORD = "changed";
    expect(tokenValid(tok)).toBe(false);
  });
  it("Cookie flags", () => {
    expect(sessionCookie(req())).toMatch(/HttpOnly; SameSite=Lax; Max-Age=2592000$/);
    expect(sessionCookie(new Request("https://x/"))).toMatch(/; Secure$/);
  });
  it("Only same-site redirects", () => {
    expect(safeNext("/3d/prism?x=1")).toBe("/3d/prism?x=1");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil", null, 5]) expect(safeNext(bad)).toBe("/");
  });
});

describe("Internal services hidden (status-dashboard)", () => {
  const cfg = { services: [svc("Public", "Public"), svc("Admin", "Admin", true), svc("Shared", "Both", true), svc("Pub2", "Both")], hosts: [{ monitor: "NAS" }], internet: null } as never;
  const all = ["Public", "Admin", "Both", "NAS", "Other"].map(mon);
  it("Visitor", () => {
    expect(visibleServices((cfg as { services: ServiceView[] }).services, false).map((s) => s.name)).toEqual(["Public", "Pub2"]);
    expect(visibleMonitors(cfg, all, false).map((m) => m.ref)).toEqual(["Public", "Both", "NAS", "Other"]);
  });
  it("Visitor, UNLISTED internal: only monitors the page uses", () => {
    const withU = { ...(cfg as object), unlistedInternal: true, internet: { monitor: "Net" } } as never;
    const mons = [...all, mon("Net"), mon("check:https://x")];
    expect(visibleMonitors(withU, mons, false).map((m) => m.ref)).toEqual(["Public", "Both", "NAS", "Net", "check:https://x"]);
    expect(visibleMonitors(withU, mons, true)).toHaveLength(mons.length);
  });
  it("Admin sees all", () => {
    expect(visibleMonitors(cfg, all, true)).toHaveLength(5);
  });
});
