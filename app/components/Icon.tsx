import type { CSSProperties } from "react";

/** A 24x24 SVG path, or a fetched icon (src) drawn as a one-colour mask, both in currentColor. */
export function Icon({ path, src, size = 32 }: { path?: string | null; src?: string | null; size?: number }) {
  if (src) {
    const mask = `url("${src}") center / contain no-repeat`;
    const style: CSSProperties = { display: "block", width: size, height: size, background: "currentColor", mask, WebkitMask: mask };
    return <span className="icon-mask" style={style} aria-hidden="true" />;
  }
  if (!path) return null;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
