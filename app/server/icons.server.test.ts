import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRemoteIcon, resetIconCache } from "./icons.server";

const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const reply = (status: number, type: string, body = svg) => new Response(body, { status, headers: { "content-type": type } });
let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "eva-icons-test-"));
  process.env.ICON_CACHE_DIR = dir;
  resetIconCache();
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.ICON_CACHE_DIR;
});

describe("Remote icons", () => {
  it("Prefers the monochrome -light SVG", async () => {
    const f = vi.fn(async () => reply(200, "image/svg+xml"));
    await getRemoteIcon("sh", "seerr", f as typeof fetch);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith("https://cdn.jsdelivr.net/gh/selfhst/icons/svg/seerr-light.svg", expect.anything());
  });

  it("Fetches the SVG from the set's source and caches it in memory and on disk", async () => {
    const f = vi.fn(async (url: string) => (url.includes("-light") ? reply(404, "text/plain") : reply(200, "image/svg+xml")));
    const icon = await getRemoteIcon("hl", "prowlarr", f as unknown as typeof fetch);
    expect(f).toHaveBeenLastCalledWith("https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/prowlarr.svg", expect.anything());
    expect(icon?.type).toBe("image/svg+xml");
    expect(fs.existsSync(path.join(dir, "hl-prowlarr.svg"))).toBe(true);
    await getRemoteIcon("hl", "prowlarr", f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(2);
    resetIconCache(); // a restart: served from disk, no fetch
    expect((await getRemoteIcon("hl", "prowlarr", f as unknown as typeof fetch))?.type).toBe("image/svg+xml");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("Falls back to PNG when there is no SVG", async () => {
    const f = vi.fn(async (url: string) => (url.endsWith(".svg") || url.includes("-light") ? reply(404, "text/plain") : reply(200, "image/png", "png")));
    const icon = await getRemoteIcon("sh", "chaptarr", f as unknown as typeof fetch);
    expect(f).toHaveBeenLastCalledWith("https://cdn.jsdelivr.net/gh/selfhst/icons/png/chaptarr.png", expect.anything());
    expect(icon?.type).toBe("image/png");
  });

  it("Rejects the wrong content type and remembers the miss", async () => {
    const f = vi.fn(async () => reply(200, "text/html", "<html>"));
    expect(await getRemoteIcon("hl", "nope", f as typeof fetch)).toBeNull();
    expect(await getRemoteIcon("hl", "nope", f as typeof fetch)).toBeNull();
    expect(f).toHaveBeenCalledTimes(4); // 4 candidates once, then not again until the retry delay
  });

  it("Network errors give null, not a throw", async () => {
    const f = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(await getRemoteIcon("sh", "seerr", f as typeof fetch)).toBeNull();
  });

  it("Never fetches a malformed name", async () => {
    const f = vi.fn();
    expect(await getRemoteIcon("hl", "../x", f as unknown as typeof fetch)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
