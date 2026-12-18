# Design

## Decisions

- **Page names** are `slug(name)`: lower case, other characters collapsed to `-`. In Geofront a group wins over a host with the same name. The STATUS face and the overview have no `page`.
- **History**: `history.replaceState`, so turning the prism or touring Geofront does not fill the back button. The page survives a rebuild (live reload, resize).
- **Labels** are HTML surfaces drawn without depth test so they read over neighbouring towers; three lanes of height stop them stacking.
- **Card framing**: the camera distance fits the card and its anchor into the height between the header's bottom and the tour bar's top, and aims so the card sits in the middle of that band.

## Open Questions

- The yellow areas could not be reproduced in Chromium (both drawing modes, 1× and 2×). Removing the CSS blur is the best guess for Safari; John was asked which browser he uses.
