import { afterEach, describe, expect, it, vi } from "vitest";
import type { HostConfig } from "./config.server";
import { readHosts } from "./glances.server";

const mbit = (m: number) => (m * 1e6) / 8;
const answers: Record<number, Record<string, unknown>> = {
  5: { quicklook: { cpu: 12, mem: 40 }, fs: [{ mnt_point: "/", percent: 50 }], network: [{ interface_name: "eth0", bytes_recv: mbit(100), bytes_sent: mbit(10) }] },
  4: { quicklook: { cpu: 21, mem: 60 }, fs: [{ mnt_point: "/", percent: 70 }], network: [{ interface_name: "eth0", bytes_recv_rate_per_sec: mbit(200), bytes_sent_rate_per_sec: mbit(20) }] },
};

/** A Glances that serves only the given API versions, behind a login when `login` is set; records the paths asked for. */
function serve(versions: number[], login: string | null = null) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: { headers?: Record<string, string> }) => {
    const path = new URL(url).pathname;
    asked.push(path);
    if (login && init?.headers?.authorization !== login) return new Response("", { status: 401 });
    const [, , v, plugin] = path.split("/");
    const body = versions.includes(Number(v)) ? answers[Number(v)]?.[plugin] : undefined;
    return body === undefined ? new Response("{\"detail\":\"Not Found\"}", { status: 404 }) : Response.json(body);
  });
  return asked;
}

let n = 0;
const host = (glancesAuth: string | null = null): HostConfig => ({ name: `host-${++n}`, glances: `http://10.0.0.${n}:61208`, disk: "/", iface: null, linkMbit: 1000, glancesAuth }) as HostConfig;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("host-metrics: Glances API version detection", () => {
  it("Glances 5: reads /api/5", async () => {
    const asked = serve([5]);
    const [r] = await readHosts([host()]);
    expect(r.metrics).toMatchObject({ cpu: 12, mem: 40, disk: 50, rxMbit: 100, txMbit: 10 });
    expect(asked.every((p) => p.startsWith("/api/5/"))).toBe(true);
  });

  it("Glances 4: falls back to /api/4 after a 404, then asks /api/4 first", async () => {
    const asked = serve([4]);
    const h = host();
    const [r] = await readHosts([h]);
    expect(r.metrics).toMatchObject({ cpu: 21, mem: 60, disk: 70, rxMbit: 200, txMbit: 20 });
    asked.length = 0;
    const later = Date.now() + 6_000; // past the reading cache
    vi.spyOn(Date, "now").mockReturnValue(later);
    await readHosts([h]);
    expect(asked.every((p) => p.startsWith("/api/4/"))).toBe(true);
  });

  it("neither version: no metrics, an error naming both", async () => {
    serve([]);
    const [r] = await readHosts([host()]);
    expect(r.metrics).toBeNull();
    expect(r.error).toMatch(/v5 or v4/);
  });

  it("other failures are not retried on another version", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => (asked.push(new URL(url).pathname), new Response("", { status: 500 })));
    const [r] = await readHosts([host()]);
    expect(r.error).toMatch(/HTTP 500/);
    expect(asked.every((p) => p.startsWith("/api/5/"))).toBe(true);
  });
});

describe("host-metrics: Glances login", () => {
  const login = `Basic ${Buffer.from("glances:pw").toString("base64")}`;

  it("sends the login and reads the metrics", async () => {
    serve([5], login);
    const [r] = await readHosts([host(login)]);
    expect(r.metrics).toMatchObject({ cpu: 12 });
  });

  it("Login needed but not configured: error says so, no fallback to v4", async () => {
    const asked = serve([5, 4], login);
    const [r] = await readHosts([host()]);
    expect(r.metrics).toBeNull();
    expect(r.error).toMatch(/HTTP 401: Glances wants a login; set glances_password_env/);
    expect(asked.every((p) => p.startsWith("/api/5/"))).toBe(true);
  });

  it("Wrong password: error says Glances refused it", async () => {
    serve([5], login);
    const [r] = await readHosts([host(`Basic ${Buffer.from("glances:nope").toString("base64")}`)]);
    expect(r.error).toMatch(/HTTP 401: Glances refused the user name or password/);
  });
});
