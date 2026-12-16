# Proposal

## Why

Some services aren't web pages. A game server (Project Zomboid) is joined by typing its address into the game, so a link tile that opens a URL is no use. The tile should copy the address instead.

## What Changes

- A service may give `copy: "<text>"` instead of `url`. Exactly one of the two is required.
- A copy tile is a button. Selecting it copies the text and shows COPIED on the tile for two seconds. If the browser refuses, it shows COPY FAILED and puts the text in the description so it can be read off.
- Copying works on plain-http LAN pages, where the async clipboard API is unavailable, by falling back to `document.execCommand("copy")`.

## Capabilities

### Modified Capabilities

- `dashboard-config`: service fields.
- `status-dashboard`: quicklinks.

## Impact

- `app/server/config.server.ts`, `app/lib/types.ts`, `app/routes/home.tsx`, `app/app.css`, README, sample and mock services.yaml, tests.

## Questions and answers

1. Project Zomboid should "copy an IP to clipboard and not be a redirect" (John, 16 Dec).
