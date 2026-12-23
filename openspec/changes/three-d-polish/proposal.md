# Proposal

## Why

John's first look at the 3D mode (18 Dec):
- "buggy yellow areas over the text/buttons" on the Prism;
- "geofront building focus cuts off summary UI and isn't clear which building is which service. Perhaps utilise on hover";
- "make the active page in either 3d mode (focused page or set of services) a url param so people can bookmark to go direct to a page";
- "make the building in the geofront more themed/aesthetic".

## What Changes

- `?page=<name>` on `/3d/prism` (a face: `media`, `system` …) and `/3d/geofront` (a group's district or a host: `downloads`, `the-puddle` …) opens that page. Moving to another page updates the address without adding history entries. Names are lower case with dashes.
- Geofront: hovering a building or machine names it (pointer cursor, brighter outline). While a district is in focus, every building in it shows its name and response time on a label with a lead line down to its tower.
- Geofront: the detail card is framed inside the free area between the header and the tour bar, so it is never cut off.
- Geofront buildings restyled as Tokyo-3 towers: octagonal shafts with strip windows, a hazard-striped foot, a stepped crown with a glowing line, and an antenna with a blinking beacon in the service's status colour (fast blink when down).
- Panels are drawn with CSS 3D by default; HTML-in-Canvas is opt-in with `?render=hic`. John's Chrome drew HTML-in-Canvas panels as orange and dark blocks out of step with their text (18 Dec, still there after removing the blur), which could not be reproduced here; the API is still experimental.
- District tags sit above their tallest tower, and rise above the detail card while one of their services is open (John: "align the name higher so they don't overlap").
- CSS 3D fallback no longer blurs panels while the prism turns (Safari draws filtered 3D elements out of place; the likely cause of the yellow areas).
- Prism swipe follows the finger and snaps to the nearest face on release; a third of a face or a quick flick turns it (John: "closer tracking of swiping").
- On phones the Prism shifts with the motion sensor (parallax, like a home screen), resting position follows the phone slowly; iOS asks permission on the first tap. Off with reduced motion.

## Capabilities

### Modified Capabilities

- `three-d-mode`: page URLs, Geofront labels and card framing.
- Desktop Prism group faces show that group's response history and 24 h uptime under the tiles; phones leave them out.

## Impact

`app/three-d/{env,prism,geofront,surfaces}.ts`, `app/routes/three-d.tsx`.

## Questions and answers

None asked: each item is John's own request, built as worded. Which browser shows the yellow areas is still open (see design).
