import type { SystemPayload } from "~/lib/types";
import { configStatus, getConfig } from "./config.server";
import { getStatus } from "./status.server";
import { getSystem } from "./glances.server";
import { warmIcons } from "./icons.server";
import { adminState, isAdmin, visibleMonitors, visibleServices } from "./auth.server";

/** Everything a dashboard page (Default or 3D) needs for its first render; both modes share it. */
export async function loadPage(request: Request) {
  const cfg = getConfig();
  const admin = isAdmin(request);
  const services = visibleServices(cfg.services, admin);
  warmIcons(services.map((s) => s.iconSrc));
  const status = await getStatus();
  return {
    title: cfg.title,
    services,
    internet: cfg.internet,
    network: cfg.network,
    site: cfg.site,
    hosts: cfg.hosts.map(({ name, monitor, hasGlances, group, kind, via }) => ({ name, monitor, hasGlances, group, kind, via })),
    system: (await getSystem(cfg.hosts)) as SystemPayload,
    systemMs: Number(process.env.POLL_SYSTEM_MS ?? 10_000),
    groups: [...new Set(services.map((s) => s.group))],
    unlistedInternal: cfg.unlistedInternal,
    status: { ...status, monitors: visibleMonitors(cfg, status.monitors, admin) },
    admin: adminState(request),
    pollMs: Number(process.env.POLL_HEARTBEAT_MS ?? 30_000),
    configVersion: configStatus().version,
    configError: configStatus().error,
  };
}

export type PageData = Awaited<ReturnType<typeof loadPage>>;

/** The view cookie: which mode this browser last picked. */
export const VIEW_COOKIE = "eva-view";
export function viewFromCookie(header: string | null): "default" | "prism" | "geofront" | null {
  const m = /(?:^|;\s*)eva-view=(default|prism|geofront)(?:;|$)/.exec(header ?? "");
  return (m?.[1] as "default" | "prism" | "geofront" | undefined) ?? null;
}
