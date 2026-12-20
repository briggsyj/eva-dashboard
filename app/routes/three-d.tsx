import { useEffect, useMemo, useRef, useState } from "react";
import { redirect, useSearchParams } from "react-router";
import type { Route } from "./+types/three-d";
import { EvaShell } from "~/components/evangelion/shell";
import { TopBar, useConfigReload, usePoll } from "~/components/live";
import { buildSceneModel, structureKey, type SceneModel } from "~/lib/scene-model";
import type { StatusPayload, SystemPayload } from "~/lib/types";
import { loadPage } from "~/server/page-data.server";
import type { SceneHandle } from "~/three-d/env";
import "~/three-d/three-d.css";

const SCENES = ["prism", "geofront"] as const;
type Scene = (typeof SCENES)[number];

export async function loader({ params, request }: Route.LoaderArgs) {
  const scene = (params.scene ?? "prism") as Scene;
  if (!SCENES.includes(scene)) throw redirect("/3d");
  return { ...(await loadPage(request)), scene };
}

export const meta: Route.MetaFunction = ({ data }) => [{ title: data?.title ?? "HOME // STATUS" }];

/** "webgl" when the browser can draw a scene, "none" when it cannot, null before we know (server render) */
function useWebGL() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setOk(!!(c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

/** a coarse size class: the scene lays itself out for the viewport, so it is rebuilt when this changes */
function useSizeClass() {
  const [k, setK] = useState("");
  useEffect(() => {
    const read = () => `${Math.round(innerWidth / 160)}x${Math.round(innerHeight / 160)}`;
    setK(read());
    let t: ReturnType<typeof setTimeout>;
    const on = () => { clearTimeout(t); t = setTimeout(() => setK(read()), 350); };
    addEventListener("resize", on);
    return () => { clearTimeout(t); removeEventListener("resize", on); };
  }, []);
  return k;
}

export default function ThreeD({ loaderData }: Route.ComponentProps) {
  const { title, site, groups, services, hosts, internet, scene, system: systemInitial, systemMs, status: initial, pollMs } = loaderData;
  const configError = useConfigReload(loaderData.configVersion, loaderData.configError);
  const { data: status, failed, nextAt } = usePoll<StatusPayload>("/api/status", initial, pollMs, configError.onResponse);
  const { data: system } = usePoll<SystemPayload>("/api/system", systemInitial, systemMs);
  const stale = !status.ok || failed;
  const model = useMemo(
    () => buildSceneModel({ title, site, groups, services, hosts, internet }, status, system, stale),
    [title, site, groups, services, hosts, internet, status, system, stale],
  );
  const webgl = useWebGL();
  const sizeClass = useSizeClass();
  const [params] = useSearchParams();
  const force = params.get("render") === "hic" ? ("hic" as const) : ("css3d" as const);
  // the open face or place lives in ?page= so it can be bookmarked; kept across rebuilds, read once per scene
  const pageRef = useRef<string | null>(params.get("page"));
  const sceneRef = useRef(scene);
  if (sceneRef.current !== scene) {
    sceneRef.current = scene;
    pageRef.current = params.get("page");
  }

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const handle = useRef<SceneHandle<SceneModel> | null>(null);
  const latest = useRef(model);
  latest.current = model;
  const [mode, setMode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const layout = structureKey(model);

  // build the scene (three.js loads here, on demand), rebuild when the layout or the viewport changes
  useEffect(() => {
    if (!webgl || !sizeClass || !stageRef.current || !rootRef.current || !hintRef.current) return;
    let gone = false;
    const onPage = (p: string | null) => {
      pageRef.current = p;
      const u = new URL(location.href);
      if (p) u.searchParams.set("page", p);
      else u.searchParams.delete("page");
      // replace, not push: turning the prism should not fill the back button's history
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    };
    const opts = { host: stageRef.current, overlay: rootRef.current, hint: hintRef.current, force, page: pageRef.current, onPage };
    const load = scene === "geofront" ? import("~/three-d/geofront") : import("~/three-d/prism");
    load
      .then((mod) => {
        if (gone) return;
        handle.current = mod.start(opts, latest.current);
        setMode(handle.current.mode);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    return () => {
      gone = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, [webgl, sizeClass, scene, layout, force]);

  useEffect(() => handle.current?.update(model), [model]);

  const down = model.services.filter((x) => x.s === 0).length;
  useEffect(() => {
    document.title = down ? `(${down} DOWN) ${title}` : title;
  }, [down, title]);

  return (
    <EvaShell theme="original">
      <div className="three-page" ref={rootRef} data-stale={stale ? "" : undefined} data-render={mode ?? undefined}>
        <div className="three-stage" ref={stageRef} />
        {webgl === null || (webgl && !mode && !error) ? <div className="three-loading">LOADING 3D…</div> : null}
        <TopBar className="three-top" title={title} nextAt={nextAt} stale={stale} overall={model.summary.overall} mode={scene} admin={loaderData.admin} />
        {(webgl === false || error) && (
          <div className="three-notice eu-alert" data-variant="warning" role="alert">
            <div className="eu-alert-rail" aria-hidden />
            <div className="eu-alert-body">
              <div className="eu-alert-head"><span className="eu-alert-title">3D NOT AVAILABLE</span></div>
              <p className="eu-alert-desc">
                {error ? `The 3D view failed to start (${error}). ` : "This browser cannot draw 3D (no WebGL). "}
                <a href="/" onClick={() => { document.cookie = "eva-view=default; path=/; max-age=31536000; samesite=lax"; }}>Open the Default view</a>
              </p>
            </div>
          </div>
        )}
        {configError.error && (
          <div className="three-notice eu-alert" data-variant="warning" role="alert">
            <div className="eu-alert-rail" aria-hidden />
            <div className="eu-alert-body">
              <div className="eu-alert-head"><span className="eu-alert-title">SERVICES.YAML HAS ERRORS · RUNNING THE LAST GOOD CONFIG</span></div>
              <p className="eu-alert-desc" style={{ whiteSpace: "pre-line" }}>{configError.error}</p>
            </div>
          </div>
        )}
        <p className="three-ui three-hint" ref={hintRef} />
      </div>
    </EvaShell>
  );
}
