import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useRevalidator } from "react-router";
import { mdiLock, mdiLockOpenVariant } from "@mdi/js";
import { EvaStatusPlate, type EvaStatusTone } from "~/components/evangelion/sync/status-plate";
import type { Overall } from "~/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");

/** True after hydration; times are formatted in the viewer's zone, so only then. */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

/** Polls /api/status; pauses while the tab is hidden and refreshes when it comes back. */
export function usePoll<T>(url: string, initial: T, intervalMs: number, onResponse?: (res: Response) => void) {
  const [data, setData] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [nextAt, setNextAt] = useState<number | null>(null);
  const lastLoad = useRef(Date.now());

  const load = useCallback(async () => {
    lastLoad.current = Date.now();
    try {
      const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onResponse?.(res);
      setData((await res.json()) as T);
      setFailed(false);
    } catch {
      setFailed(true); // keep showing the last good data
    }
    setNextAt(Date.now() + intervalMs);
  }, [url, intervalMs, onResponse]);

  useEffect(() => {
    setNextAt(Date.now() + intervalMs);
    const tick = setInterval(() => !document.hidden && void load(), intervalMs);
    const wake = () => !document.hidden && Date.now() - lastLoad.current > 5_000 && void load();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
    };
  }, [load, intervalMs]);

  return { data, failed, nextAt };
}

/**
 * Live reload: the status poll says which services.yaml version the server runs. When it differs from the one
 * this page was drawn with, reload the page's data (tiles, map, title) in place. Also tracks an error in the
 * file on disk, shown while the server keeps the last good config.
 */
export function useConfigReload(version: number, initialError: string | null) {
  const revalidator = useRevalidator();
  const [error, setError] = useState(initialError);
  const latest = useRef({ version, revalidator });
  latest.current = { version, revalidator };
  const onResponse = useCallback((res: Response) => {
    const raw = res.headers.get("x-config-error");
    setError(raw ? decodeURIComponent(raw) : null);
    const v = Number(res.headers.get("x-config-version"));
    const { version: shown, revalidator: r } = latest.current;
    if (v && v !== shown && r.state === "idle") void r.revalidate();
  }, []);
  useEffect(() => setError(initialError), [initialError]);
  return { error, onResponse };
}

export function Clock({ nextAt }: { nextAt: number | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const d = now == null ? null : new Date(now);
  const left = now == null || nextAt == null ? null : Math.max(0, Math.round((nextAt - now) / 1000));
  return (
    <>
      <span>SYNC <b>{left == null ? "--:--" : `${pad(Math.floor(left / 60))}:${pad(left % 60)}`}</b></span>
      <span>{d ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : "--:--:--"}</span>
    </>
  );
}

export type ViewMode = "default" | "prism" | "geofront";

/** Remembers the picked mode for a year, so `/` opens it next time. */
export function rememberView(mode: ViewMode) {
  document.cookie = `eva-view=${mode}; path=/; max-age=31536000; samesite=lax`;
}

/** True when the browser can draw WebGL at all; 3D is offered only then. */
function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * DEFAULT | 3D switch in the header, plus PRISM | GEOFRONT while in 3D. Hidden after hydration when the
 * browser has no WebGL (the server render always includes it, so the first paint matches).
 */
export function ViewSwitch({ mode }: { mode: ViewMode }) {
  const [webgl, setWebgl] = useState(true);
  useEffect(() => setWebgl(hasWebGL()), []);
  if (!webgl && mode === "default") return null;
  const three = mode !== "default";
  const scene = three ? mode : "prism";
  const link = (to: string, m: ViewMode, label: string, current: boolean) => (
    <Link to={to} onClick={() => rememberView(m)} aria-current={current ? "page" : undefined}>{label}</Link>
  );
  return (
    <span className="view-switch">
      <span className="seg" role="group" aria-label="View">
        {link("/", "default", "DEFAULT", !three)}
        {link(`/3d/${scene}`, scene, "3D", three)}
      </span>
      {three && (
        <span className="seg seg-sub" role="group" aria-label="3D scene">
          {link("/3d/prism", "prism", "PRISM", mode === "prism")}
          {link("/3d/geofront", "geofront", "GEOFRONT", mode === "geofront")}
        </span>
      )}
    </span>
  );
}

/** header plate per overall state; ALL NOMINAL, ALERT and LINK LOST are unchanged */
export const PLATE = {
  down: { tone: "alert", label: "ALERT", jp: "非常" },
  pending: { tone: "warn", label: "PENDING", jp: "保留" },
  standby: { tone: "neutral", label: "STANDBY", jp: "待機" },
  nominal: { tone: "ok", label: "NOMINAL", jp: "正常" },
} satisfies Record<Overall, { tone: EvaStatusTone; label: string; jp: string }>;

/** The dashboard's header, the same in both modes: title, view switch, SYNC countdown, clock and status plate. */
export type AdminState = { enabled: boolean; loggedIn: boolean };

const lockIcon = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/**
 * Admin log-in: a small padlock that opens a panel (plain form posts, so it works without scripts);
 * logged in, it reads ADMIN | LOG OUT. Nothing at all when no ADMIN_PASSWORD is set.
 */
export function AdminControl({ admin }: { admin: AdminState }) {
  const loc = useLocation();
  const params = new URLSearchParams(loc.search);
  const problem = params.get("login");
  const [open, setOpen] = useState(!!problem);
  const box = useRef<HTMLDivElement>(null);
  params.delete("login");
  const rest = params.toString();
  const next = loc.pathname + (rest ? `?${rest}` : "");

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const click = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => (document.removeEventListener("keydown", key), document.removeEventListener("mousedown", click));
  }, [open]);

  if (!admin.enabled) return null;
  if (admin.loggedIn) {
    return (
      <form method="post" action="/logout" className="adm-on">
        <input type="hidden" name="next" value={next} />
        {lockIcon(mdiLockOpenVariant)}
        <span>ADMIN</span>
        <button type="submit" title="Log out">LOG OUT</button>
      </form>
    );
  }
  return (
    <div className="adm" ref={box}>
      <button type="button" className="adm-btn" aria-label="Admin log in" aria-expanded={open} title="Admin log in" onClick={() => setOpen((o) => !o)}>{lockIcon(mdiLock)}</button>
      {open && (
        <form method="post" action="/login" className="adm-pop">
          <h3>ADMIN <i>管理者</i></h3>
          <input type="hidden" name="next" value={next} />
          <label>USER<input name="username" autoComplete="username" defaultValue="" required /></label>
          <label>PASSWORD<input name="password" type="password" autoComplete="current-password" autoFocus required /></label>
          {problem && <p role="alert" className="adm-err">{problem === "wait" ? "TOO MANY TRIES · WAIT A MINUTE" : "WRONG USER OR PASSWORD"}</p>}
          <button type="submit">LOG IN</button>
        </form>
      )}
    </div>
  );
}

export function TopBar({ title, nextAt, stale, overall, mode, className, admin }: { title: string; nextAt: number | null; stale: boolean; overall: Overall; mode: ViewMode; className?: string; admin?: AdminState }) {
  const plate = PLATE[overall];
  return (
    <header className={className ? `bar ${className}` : "bar"}>
      <div className="bar-title">
        <span className="bar-jp">状態</span>
        <h1>{title.split("//").map((p, i) => (i ? <span key={i}><em> // </em>{p.trim()}</span> : p.trim()))}</h1>
      </div>
      <div className="bar-meta">
        <ViewSwitch mode={mode} />
        {admin && <AdminControl admin={admin} />}
        <Clock nextAt={nextAt} />
        <EvaStatusPlate tone={stale ? "warn" : plate.tone} label={stale ? "LINK LOST" : plate.label} labelJp={stale ? "断絶" : plate.jp} />
      </div>
    </header>
  );
}
