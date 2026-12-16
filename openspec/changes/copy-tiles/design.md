# Design

Config: `url` and `copy` are both optional strings; the parser requires exactly one and validates `url` as before. `ServiceView.url` becomes `string | null` and gains `copy: string | null`.

UI: `Quicklink` renders a `<button>` styled like the link tile when `copy` is set. `copyText` uses `navigator.clipboard.writeText` in a secure context and otherwise a hidden, selected `<textarea>` with `execCommand("copy")`, which browsers still honour on http. The state tag slot shows COPIED / COPY FAILED for two seconds, ahead of the status tag. Copy tiles keep their status lamp and monitor matching.
