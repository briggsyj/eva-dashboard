# Design

## Context

`app/root.tsx` renders the document head and has no icon link. Config is parsed once at start in `app/server/config.server.ts` (`site`, `title`, ...). The server already fetches and caches remote icons for service tiles (`routes/icons.ts`).

## Decisions

- **File favicons** (the main case): a path relative to the `services.yaml` folder (`/config` in the image), mounted read-only next to it. The server reads it once, checks its first bytes (SVG, PNG, JPEG or ICO, at most 512 KB) and serves it at `/favicon`; a missing or invalid file logs a warning and serves the built-in icon. John's duck is such a file on his server, so it stays out of the repo.
- **URL favicons**: `<link rel="icon" href={favicon}>` points straight at an http(s) or `data:` URL.
- **Built-in icon** is an SVG served at `/favicon.svg` (and `/favicon.ico` redirects to the configured or built-in icon, for browsers that ask by default). Hexagon in the accent orange `#f08724` on `#060405`.
- **Home-screen icon** at `/apple-touch-icon.png`: iOS needs PNG, so the server reads the favicon (reads the file, decodes a `data:` URL or fetches an http(s) URL, with the same timeout and caching as tile icons), converts SVG to a 180×180 PNG, caches the result in memory, and falls back to the built-in PNG on any error.
- **SVG to PNG**: `@resvg/resvg-js` (MPL-2.0, prebuilt binaries, no system libraries). Alternative `sharp` is heavier and pulls in libvips. Add it to THIRD_PARTY_NOTICES.
- No build step for the built-in PNG: the same converter renders the built-in SVG once at start.

## Risks

- A native module in the Docker image: check the image build on the release architecture(s).
- A very large or hostile SVG from a URL: LAN-only app, but cap the fetched size (e.g. 512 KB) and render time is bounded by the fixed output size.

## Open Questions

None.
