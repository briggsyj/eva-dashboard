# Design

CSS only, plus one prop. Breakpoints: 1100 px (tablet: tile tags move to the top edge) and 560 px (phone: single-column timers and system panels, page padding 12 px). `.readouts` uses `minmax(min(440px, 100%), 1fr)` so a timer never forces width, and `.readouts .outage` overrides the library's 680 px cap. The system map keeps its own horizontal scroll as a fallback but may shrink to 0.4 scale before using it.

Checked with Playwright against the mock incident scenario at 1440, 1180, 820, 390 and 360 px wide: `scrollWidth` equals the viewport at each.
