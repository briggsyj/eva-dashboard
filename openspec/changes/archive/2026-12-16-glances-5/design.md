# Design

## Detection

`glances.server.ts` keeps a map of Glances address → API version. A reading fetches `quicklook`, `fs` and `network` with the remembered version, or v5 then v4 when none is known. Only an HTTP 404 moves on to the next version; timeouts, refused connections and other statuses are errors for that machine as before, so a down Glances costs one attempt, not two. A 404 forgets the remembered version.

Checked against the Glances 5.0.0 source: `/api/5/<plugin>`; `quicklook.cpu/mem` and `fs[].mnt_point/percent` are as in v4; network fields declared `rate: True` (`bytes_recv`, `bytes_sent`) hold the per-second rate and `bytes_*_cumul` the counters.

## Open Questions

None.
