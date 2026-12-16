# Tasks

## 1. Config

- [ ] 1.1 Parse optional `favicon` (http(s) or `data:image/` URL); report an invalid value as a config error
- [ ] 1.2 Tests for default, URL, data URL and invalid value

## 2. Icons

- [ ] 2.1 Built-in hexagon SVG served at `/favicon.svg`; `/favicon.ico` redirects to it
- [ ] 2.2 `/apple-touch-icon.png`: read the configured icon, convert SVG to 180×180 PNG, cache, fall back to the built-in icon
- [ ] 2.3 Icon and apple-touch-icon links in `app/root.tsx`
- [ ] 2.4 Tests for the conversion and fallback

## 3. Docs and checks

- [ ] 3.1 `docs/configuration.md` and THIRD_PARTY_NOTICES (`@resvg/resvg-js`)
- [ ] 3.2 Typecheck, tests, Docker image build; check the tab and home-screen icons against the mock
- [ ] 3.3 Add the duck (option C) as a `data:` URL to John's own `/mnt/project-files/server-config/services.yaml`
