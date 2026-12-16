# Tasks

## 1. Config

- [x] 1.1 Parse optional `favicon` (http(s) or `data:image/` URL); report an invalid value as a config error
- [x] 1.2 Tests for default, URL, data URL and invalid value

## 2. Icons

- [x] 2.1 Built-in hexagon SVG served at `/favicon.svg`; `/favicon.ico` redirects to it
- [x] 2.2 `/apple-touch-icon.png`: read the configured icon, convert SVG to 180×180 PNG, cache, fall back to the built-in icon
- [x] 2.3 Icon and apple-touch-icon links in `app/root.tsx`
- [x] 2.4 Tests for the conversion and fallback

## 3. Docs and checks

- [x] 3.1 `docs/configuration.md` and THIRD_PARTY_NOTICES (`@resvg/resvg-js`)
- [x] 3.2 Typecheck, tests, production build; check the tab and home-screen icons against the mock (Docker image build left to CI: no Docker daemon here)
- [x] 3.3 Add the duck (option C) to John's own config: `favicon.svg` next to his `services.yaml`, `favicon: favicon.svg`

## 4. File favicons

- [x] 4.1 Accept an image file path (relative to the services.yaml folder); serve it at `/favicon`; warn and fall back when missing or not an image
- [x] 4.2 Use the file for the home-screen icon; tests; docs (mount line)
