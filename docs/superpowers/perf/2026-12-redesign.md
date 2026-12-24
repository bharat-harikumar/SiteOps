# Speed of the redesign, December 2026

Old UI (tag `original-ui-2026-12`) against the new one: production builds, the
same local database, Chromium at 390 × 844, median of three cold loads without
the service worker. The list page holds 200 entries.

- **Slow phone:** 6× slower CPU, 1.6 Mbit/s, 150 ms delay
- **Mid phone:** 2× slower CPU, 9 Mbit/s, 60 ms delay

| Page | Phone | Main content, old | Main content, new | Response to a tap, new | Download, old | Download, new |
|---|---|---|---|---|---|---|
| Home | slow | 2.92 s | 0.68 s | 72 ms | 403 KB | 360 KB |
| 200 entries | slow | 3.01 s | 0.78 s | 88 ms | 515 KB | 404 KB |
| Labour form | slow | 3.12 s | 0.68 s | 64 ms | 594 KB | 385 KB |
| Home | mid | 0.70 s | 0.20 s | 40 ms | 403 KB | 426 KB |
| 200 entries | mid | 0.83 s | 0.22 s | 48 ms | 584 KB | 468 KB |
| Labour form | mid | 0.84 s | 0.20 s | 40 ms | 594 KB | 381 KB |

Main content is the Largest Contentful Paint. It was checked against the moment
real site names and entries show, not a placeholder: 0.67 s now, 2.95 s before.
The old screens faded in with a script, so they stayed blank until all of it had
loaded. No scroll frame took longer than 25 ms on either.

Taps on the old list answered in 24 ms on the slow phone, faster than the new
88 ms; both are well under the 200 ms that people notice.

Not measured: a real phone, and iOS Safari.
