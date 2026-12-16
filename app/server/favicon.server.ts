import fs from "node:fs/promises";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { faviconKind } from "./config.server";

/** Built-in icon: an orange hexagon on black, used when services.yaml sets no `favicon:`. */
export const DEFAULT_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="10" fill="#060405"/>
  <polygon points="32,7 53.7,19.5 53.7,44.5 32,57 10.3,44.5 10.3,19.5" fill="none" stroke="#f08724" stroke-width="6" stroke-linejoin="miter"/>
  <polygon points="32,22 40.7,27 40.7,37 32,42 23.3,37 23.3,27" fill="#f08724"/>
</svg>`;

export const TOUCH_SIZE = 180;
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 5000;
const RETRY_MS = 10 * 60 * 1000;

export interface ImageFile {
  type: string;
  body: Uint8Array<ArrayBuffer>;
}

const bytes = (b: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(b);

/** Render an SVG to a square PNG of the home-screen size, on a black background (iOS shows transparency as black anyway). */
export function svgToPng(svg: string | Uint8Array): Uint8Array<ArrayBuffer> {
  const r = new Resvg(typeof svg === "string" ? svg : Buffer.from(svg), { fitTo: { mode: "width", value: TOUCH_SIZE }, background: "#060405" });
  return bytes(r.render().asPng());
}

const isIco = (b: Uint8Array) => b.length > 4 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0;

/** Content type of an icon file, from its first bytes; null if it is not an image the dashboard serves. */
export function imageType(b: Uint8Array): string | null {
  if (isPng(b)) return "image/png";
  if (isJpeg(b)) return "image/jpeg";
  if (isIco(b)) return "image/x-icon";
  if (looksSvg(b)) return "image/svg+xml";
  return null;
}

/** A file path in `favicon:` is relative to the folder holding services.yaml (/config in the image). */
export function faviconFile(favicon: string, configPath = process.env.CONFIG_PATH ?? "./services.yaml"): string {
  return path.resolve(path.dirname(configPath), favicon);
}

const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const looksSvg = (b: Uint8Array) => /<svg[\s>]/i.test(Buffer.from(b.subarray(0, 4096)).toString("utf8"));

/** PNG and JPEG are served as they are; SVG is converted to PNG; anything else is refused (null). */
export function toTouchIcon(body: Uint8Array): ImageFile | null {
  if (isPng(body)) return { type: "image/png", body: bytes(body) };
  if (isJpeg(body)) return { type: "image/jpeg", body: bytes(body) };
  if (looksSvg(body)) return { type: "image/png", body: svgToPng(body) };
  return null;
}

/** Read a data: URL, a file or an http(s) URL, at most MAX_BYTES. */
export async function readImage(url: string, fetchImpl: typeof fetch = fetch): Promise<Uint8Array | null> {
  if (faviconKind(url) === "file") {
    const file = faviconFile(url);
    if ((await fs.stat(file)).size > MAX_BYTES) return null;
    return new Uint8Array(await fs.readFile(file));
  }
  if (url.startsWith("data:")) {
    const comma = url.indexOf(",");
    if (comma < 0) return null;
    const meta = url.slice(5, comma);
    const data = url.slice(comma + 1);
    const body = meta.endsWith(";base64") ? Buffer.from(data, "base64") : Buffer.from(decodeURIComponent(data), "utf8");
    return body.length <= MAX_BYTES ? body : null;
  }
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) return null;
  const body = new Uint8Array(await res.arrayBuffer());
  return body.length <= MAX_BYTES ? body : null;
}

let siteIcon: { favicon: string; icon: ImageFile | null } | null = null;

/** The favicon file named in services.yaml, read once; null if it is missing or not an image. */
export async function getFaviconFile(favicon: string): Promise<ImageFile | null> {
  if (siteIcon?.favicon === favicon) return siteIcon.icon;
  let icon: ImageFile | null = null;
  try {
    const body = await readImage(favicon);
    const type = body && imageType(body);
    if (body && type) icon = { type, body: bytes(body) };
    else console.warn(`[favicon] ${faviconFile(favicon)} is not an SVG, PNG, JPEG or ICO image (or is over 512 KB); using the built-in icon`);
  } catch (e) {
    console.warn(`[favicon] cannot read ${faviconFile(favicon)}: ${e instanceof Error ? e.message : e}; using the built-in icon`);
  }
  siteIcon = { favicon, icon };
  return icon;
}

let defaultPng: ImageFile | null = null;
export function defaultTouchIcon(): ImageFile {
  return (defaultPng ??= { type: "image/png", body: svgToPng(DEFAULT_FAVICON_SVG) });
}

let cached: { url: string; icon: ImageFile } | null = null;
let failed: { url: string; at: number } | null = null;

/** The home-screen icon for the configured favicon; the built-in icon if none is set or it cannot be read. */
export async function getTouchIcon(favicon: string | null, fetchImpl: typeof fetch = fetch): Promise<{ icon: ImageFile; fallback: boolean }> {
  if (!favicon) return { icon: defaultTouchIcon(), fallback: false };
  if (cached?.url === favicon) return { icon: cached.icon, fallback: false };
  if (failed?.url === favicon && Date.now() - failed.at < RETRY_MS) return { icon: defaultTouchIcon(), fallback: true };
  try {
    const body = await readImage(favicon, fetchImpl);
    const icon = body && toTouchIcon(body);
    if (icon) {
      cached = { url: favicon, icon };
      return { icon, fallback: false };
    }
    console.warn("[favicon] not a PNG, JPEG or SVG image (or over 512 KB); using the built-in icon");
  } catch (e) {
    console.warn(`[favicon] cannot read the favicon: ${e instanceof Error ? e.message : e}; using the built-in icon`);
  }
  failed = { url: favicon, at: Date.now() };
  return { icon: defaultTouchIcon(), fallback: true };
}

/** Forget the cached icons (after a config reload, and in tests). */
export function resetTouchIconCache() {
  cached = null;
  siteIcon = null;
  failed = null;
}
