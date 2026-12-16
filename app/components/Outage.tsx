import { useEffect, useState } from "react";
import { EvaCountdownDigits } from "~/components/evangelion/seven-seg";
import type { MonitorView } from "~/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");

/** Ticks once a second after hydration; null on the server so SSR and the first render agree. */
export function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** The last 48 heartbeats as a strip of cells: mint up, amber pending, red down, grey maintenance. */
export function BeatStrip({ m }: { m: MonitorView }) {
  return (
    <div className="beats" role="img" aria-label={`Last ${m.beats.length} checks of ${m.name}`}>
      {m.beats.map((b, i) => (
        <span key={i} data-s={b} title={m.pings[i] != null ? `${Math.round(m.pings[i] as number)} ms` : "no reply"} />
      ))}
    </div>
  );
}

/**
 * One affected service as the show's activity-limit timer: the 7-segment
 * counts up how long it has been down (red chassis) or degraded (yellow,
 * "external power"), beside the error Kuma reported and its recent checks.
 */
export function Outage({ m }: { m: MonitorView }) {
  const now = useNow();
  const down = m.status === 0;
  const standby = m.status === 3;
  const secs = now != null && m.since ? Math.max(0, Math.floor((now - Date.parse(m.since)) / 1000)) : null;
  const over = secs != null && secs >= 10 * 3600;
  const h = secs == null ? "-" : over ? "9" : String(Math.floor(secs / 3600));
  const mm = secs == null ? "--" : over ? "59" : pad(Math.floor((secs % 3600) / 60));
  const ss = secs == null ? "--" : over ? "59" : pad(secs % 60);
  const since = now != null && m.since ? new Date(m.since).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <article className="eu-countdown-chassis outage" data-power={down ? "internal" : "external"} data-standby={standby ? "" : undefined} aria-label={`${m.name} ${down ? "down" : standby ? "on standby" : "pending"}`}>
      <div className="eu-cd-beam-top" />
      <div className="outage-grid">
        <div className="eu-cd-left">
          <div className="eu-cd-head">
            <span className="eu-cd-jp">{down ? "障害継続" : standby ? "待機継続" : "保留継続"}</span>
            <span className="eu-cd-en">{down ? "DOWN FOR" : standby ? "STANDBY FOR" : "PENDING FOR"}{over ? " 10H+" : ""}</span>
          </div>
          <EvaCountdownDigits mins={h} secs={mm} centis={ss} className="eu-cd-svg" />
          <div className="outage-units"><span>H</span><span>MIN</span><span>SEC</span></div>
        </div>
        <div className="outage-info">
          <div className="eu-cd-mid-plate">
            <strong>{m.name.toUpperCase()}</strong>
            <small>{down ? "NOT RESPONDING" : standby ? (m.lastBeat === 0 ? "PAUSED · LAST CHECK DOWN" : "MAINTENANCE OR PAUSED") : "RETRYING"}{since ? ` · SINCE ${since}` : ""}</small>
          </div>
          <p className="outage-msg">{m.message || "No message from Kuma"}</p>
          <BeatStrip m={m} />
          <div className="outage-foot">
            <span>24H {m.uptime24 == null ? "—" : `${(m.uptime24 * 100).toFixed(1)}%`}</span>
            <span>LAST {m.ping == null ? "NO REPLY" : `${Math.round(m.ping)} MS`}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
