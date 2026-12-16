# Design

## Watching

Poll with `fs.stat` every 2 s on `services.yaml` and on the favicon file (when `favicon:` is a file), comparing mtime, size and inode. Caddy's `--watch` also polls. Polling works the same on bind mounts, NFS/SMB shares and Docker Desktop, where inotify events are often missing. A change is acted on after it has been stable for one poll, so a half-written file is not read.

A single-file bind mount (`./services.yaml:/config/services.yaml`) does not see edits from editors that save by writing a new file and renaming it (vim, many GUI editors): the container keeps the old inode. A folder mount (`./config:/config:ro`) sees every save. The docs say so.

## Reload

`getConfig()` returns the current good config. A reload reads and parses the file with the existing `parseConfig`. On success it swaps the config, bumps a version number and notifies listeners. On failure it keeps the old config and stores the error. If no config was ever loaded, `getConfig()` keeps throwing the latest error, as today.

Listeners: Glances sampling restarts with the new hosts (history kept for machines that remain); favicon caches reset. URL checks need nothing: `startChecks` restarts when the list changes.

## Open tabs

`/api/status` sends `X-Config-Version` (and `X-Config-Error: 1` when the file on disk is invalid). The page compares it with the version it loaded and calls React Router's revalidate to reload its data, so tiles, map and title change without a full page reload. The status poll runs every 30 s by default, inside John's 60 s.

## Open Questions

None.
