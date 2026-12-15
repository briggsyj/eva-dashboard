import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FALLBACK_ICON, ICON_NAME, REMOTE_ICON_SETS, type RemoteIconSet } from "./config.server";

/**
 * Icons from Dashboard Icons (hl-) and selfh.st (sh-), fetched by the server from jsDelivr on first
 * use and kept in memory and on disk, so browsers on the LAN only ever load them from the dashboard.
 */
const SOURCES: Record<RemoteIconSet, string> = {
  hl: "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons",
  sh: "https://cdn.jsdelivr.net/gh/selfhst/icons",
};
const FORMATS = [
  { ext: "svg", type: "image/svg+xml" },
  { ext: "png", type: "image/png" },
] as const;
/**
 * Icons are drawn as one-colour masks, so a set's monochrome "-light" variant is tried first: a
 * full-colour logo often turns into a plain disc as a mask. Order: light SVG, SVG, light PNG, PNG.
 */
const CANDIDATES = FORMATS.flatMap((f) => [{ ...f, suffix: "-light" }, { ...f, suffix: "" }]);
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 5000;
const RETRY_MS = 10 * 60 * 1000;

export interface IconFile {
  type: string;
  body: Uint8Array<ArrayBuffer>;
}

export const PLACEHOLDER: IconFile = {
  type: "image/svg+xml",
  body: new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${FALLBACK_ICON}"/></svg>`),
};

const cacheDir = () => process.env.ICON_CACHE_DIR || path.join(os.tmpdir(), "eva-dashboard-icons");
const memory = new Map<string, IconFile>();
const failedAt = new Map<string, number>();
const inflight = new Map<string, Promise<IconFile | null>>();

export function isRemoteSet(set: string): set is RemoteIconSet {
  return Object.hasOwn(REMOTE_ICON_SETS, set);
}

async function readDisk(key: string): Promise<IconFile | null> {
  for (const f of FORMATS) {
    try {
      return { type: f.type, body: new Uint8Array(await fs.readFile(path.join(cacheDir(), `${key}.${f.ext}`))) };
    } catch {
      /* not cached in this format */
    }
  }
  return null;
}

async function writeDisk(key: string, ext: string, body: Uint8Array<ArrayBuffer>) {
  try {
    await fs.mkdir(cacheDir(), { recursive: true });
    await fs.writeFile(path.join(cacheDir(), `${key}.${ext}`), body);
  } catch (e) {
    console.warn(`[icons] cannot write cache ${cacheDir()}: ${e instanceof Error ? e.message : e}`);
  }
}

async function download(set: RemoteIconSet, name: string, fetchImpl: typeof fetch): Promise<{ file: IconFile; ext: string } | null> {
  for (const f of CANDIDATES) {
    const url = `${SOURCES[set]}/${f.ext}/${name}${f.suffix}.${f.ext}`;
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) continue;
      const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
      if (type !== f.type) continue;
      const body = new Uint8Array(await res.arrayBuffer());
      if (body.byteLength === 0 || body.byteLength > MAX_BYTES) continue;
      return { file: { type, body }, ext: f.ext };
    } catch {
      /* timeout or network error: try the next format */
    }
  }
  return null;
}

/** The icon, or null when it does not exist or cannot be fetched now (retried after 10 minutes). */
export async function getRemoteIcon(set: RemoteIconSet, name: string, fetchImpl: typeof fetch = fetch): Promise<IconFile | null> {
  if (!ICON_NAME.test(name)) return null;
  const key = `${set}-${name}`;
  const hit = memory.get(key);
  if (hit) return hit;
  const failed = failedAt.get(key);
  if (failed && Date.now() - failed < RETRY_MS) return null;
  let p = inflight.get(key);
  if (!p) {
    p = (async () => {
      const disk = await readDisk(key);
      if (disk) return disk;
      const got = await download(set, name, fetchImpl);
      if (!got) return null;
      await writeDisk(key, got.ext, got.file.body);
      return got.file;
    })();
    inflight.set(key, p);
  }
  try {
    const file = await p;
    if (file) memory.set(key, file), failedAt.delete(key);
    else failedAt.set(key, Date.now());
    return file;
  } finally {
    inflight.delete(key);
  }
}

let warmed = false;
/** Fetches every remote icon in the config once per process and logs the ones that fail. */
export function warmIcons(srcs: (string | null)[]) {
  if (warmed) return;
  warmed = true;
  for (const src of srcs) {
    const m = src && /^\/icons\/([a-z]+)\/(.+)$/.exec(src);
    if (!m || !isRemoteSet(m[1])) continue;
    const [, set, name] = m;
    void getRemoteIcon(set as RemoteIconSet, name).then((f) => {
      if (!f) console.warn(`[icons] ${set}-${name}: not found in ${REMOTE_ICON_SETS[set as RemoteIconSet]} or the source is unreachable; showing a placeholder`);
    });
  }
}

/** Test hook. */
export function resetIconCache() {
  memory.clear();
  failedAt.clear();
  inflight.clear();
  warmed = false;
}
