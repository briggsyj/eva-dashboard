import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FAVICON_SVG, faviconFile, getFaviconFile, getTouchIcon, readImage, resetTouchIconCache, toTouchIcon } from "./favicon.server";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#e31c18"/></svg>`;
const pngSize = (b: Uint8Array) => {
  const v = new DataView(b.buffer, b.byteOffset);
  return [v.getUint32(16), v.getUint32(20)];
};
const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50;
const fetchOk = (body: string) => vi.fn(async () => new Response(body)) as unknown as typeof fetch;

afterEach(() => {
  resetTouchIconCache();
  vi.unstubAllEnvs();
});

describe("Favicon file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "favicon-"));
  fs.writeFileSync(path.join(dir, "duck.svg"), SVG);
  fs.writeFileSync(path.join(dir, "notes.png"), "not an image");

  it("is relative to the services.yaml folder", () => expect(faviconFile("duck.svg", "/config/services.yaml")).toBe("/config/duck.svg"));

  it("File favicon: served with its type", async () => {
    vi.stubEnv("CONFIG_PATH", path.join(dir, "services.yaml"));
    const icon = await getFaviconFile("duck.svg");
    expect(icon?.type).toBe("image/svg+xml");
    expect(Buffer.from(icon!.body).toString()).toBe(SVG);
  });

  it("File favicon on a phone: a 180x180 PNG", async () => {
    vi.stubEnv("CONFIG_PATH", path.join(dir, "services.yaml"));
    const { icon, fallback } = await getTouchIcon("duck.svg");
    expect(fallback).toBe(false);
    expect(pngSize(icon.body)).toEqual([180, 180]);
  });

  it.each(["missing.svg", "notes.png"])("Missing or not an image: %s", async (f) => {
    vi.stubEnv("CONFIG_PATH", path.join(dir, "services.yaml"));
    expect(await getFaviconFile(f)).toBeNull();
    expect((await getTouchIcon(f)).fallback).toBe(true);
  });
});

describe("Home-screen icon", () => {
  it("SVG favicon on a phone: a 180x180 PNG", async () => {
    const { icon, fallback } = await getTouchIcon("https://example.lan/duck.svg", fetchOk(SVG));
    expect(fallback).toBe(false);
    expect(icon.type).toBe("image/png");
    expect(pngSize(icon.body)).toEqual([180, 180]);
  });

  it("Data URL is decoded without fetching", async () => {
    const f = fetchOk("");
    const { icon } = await getTouchIcon(`data:image/svg+xml;base64,${Buffer.from(SVG).toString("base64")}`, f);
    expect(f).not.toHaveBeenCalled();
    expect(isPng(icon.body)).toBe(true);
  });

  it("Unencoded data URL", async () => {
    expect(await readImage(`data:image/svg+xml,${encodeURIComponent(SVG)}`)).toEqual(Buffer.from(SVG));
  });

  it("PNG is served as is", () => {
    const png = toTouchIcon(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]));
    expect(png?.type).toBe("image/png");
    expect(png?.body.length).toBe(9);
  });

  it("No favicon: the built-in icon", async () => {
    const { icon, fallback } = await getTouchIcon(null);
    expect(fallback).toBe(false);
    expect(pngSize(icon.body)).toEqual([180, 180]);
  });

  it("Icon unreachable: falls back to the built-in icon", async () => {
    const f = vi.fn(async () => { throw new Error("ECONNREFUSED"); }) as unknown as typeof fetch;
    const { icon, fallback } = await getTouchIcon("https://example.lan/duck.svg", f);
    expect(fallback).toBe(true);
    expect((await getTouchIcon(null)).icon.body).toEqual(icon.body);
  });

  it("Not an image: falls back", async () => {
    expect((await getTouchIcon("https://example.lan/x", fetchOk("<html></html>"))).fallback).toBe(true);
  });

  it("Built-in icon is valid SVG", () => expect(toTouchIcon(new TextEncoder().encode(DEFAULT_FAVICON_SVG))?.type).toBe("image/png"));
});
