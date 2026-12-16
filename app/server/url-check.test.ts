import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { beatStates, checkView, probe, type CheckResult } from "./url-check";

const t = { ref: "check:service:Site", name: "Site", group: "TOOLS", url: "http://x" };
const r = (ok: boolean, at: number, ping: number | null = ok ? 20 : null): CheckResult => ({ at, ok, ping, message: ok ? "HTTP 200" : "HTTP 503" });

describe("URL check states", () => {
  it("One failure is pending", () => expect(beatStates([r(true, 1), r(true, 2), r(false, 3)])).toEqual([1, 1, 2]));
  it("Two failures are down", () => expect(beatStates([r(true, 1), r(false, 2), r(false, 3), r(false, 4)])).toEqual([1, 2, 0, 0]));
  it("A first failure is pending", () => expect(beatStates([r(false, 1)])).toEqual([2]));

  it("down streak starts at the second failure", () => {
    const v = checkView(t, 900, [r(true, 1000), r(false, 2000), r(false, 3000), r(false, 4000)]);
    expect(v).toMatchObject({ id: 900, ref: t.ref, name: "Site", group: "TOOLS", status: 0, ping: null, uptime24: 0.25, message: "HTTP 503", since: new Date(3000).toISOString() });
    expect(v.beats).toEqual([1, 2, 0, 0]);
    expect(v.pings).toEqual([20, null, null, null]);
  });

  it("Not checked yet", () => expect(checkView(t, 900, [])).toMatchObject({ status: 2, message: "Not checked yet", beats: [] }));

  it("shows the last 48 results", () => {
    const v = checkView(t, 900, Array.from({ length: 100 }, (_, i) => r(true, i)));
    expect(v.beats).toHaveLength(48);
    expect(v.uptime24).toBe(1);
  });
});

describe("URL probe", () => {
  let server: http.Server;
  let base = "";
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === "/slow") return; // never answers
      const code = Number(req.url?.slice(1)) || 200;
      res.writeHead(code, code === 302 ? { location: "http://127.0.0.1:1/" } : {}).end("body");
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it("Login page is up", async () => expect(await probe(`${base}/401`)).toMatchObject({ ok: true, message: "HTTP 401" }));
  it("A redirect is an answer, not followed", async () => expect(await probe(`${base}/302`)).toMatchObject({ ok: true, message: "HTTP 302" }));
  it("Server error", async () => expect(await probe(`${base}/503`)).toMatchObject({ ok: false, ping: null, message: "HTTP 503" }));
  it("up has a response time", async () => {
    const res = await probe(`${base}/200`);
    expect(res.ok).toBe(true);
    expect(res.ping).toBeGreaterThanOrEqual(0);
  });
  it("Unreachable: refused", async () => expect(await probe("http://127.0.0.1:1/")).toMatchObject({ ok: false, ping: null, message: expect.stringContaining("ECONNREFUSED") }));
  it("Unreachable: timeout", async () => expect(await probe(`${base}/slow`, 200)).toMatchObject({ ok: false, message: "no answer within 200 ms" }));
});
