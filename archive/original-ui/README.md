# Original UI (before December 2026)

A read-only copy of every screen file the "Graphite and honey" redesign changed
or removed, under its old path. Nothing here is built, tested or sent to users.

To see the old app running, use git, which also has the files that did not
change: tag `original-ui-2026-12` (commit 0951e6a).

    git switch --detach original-ui-2026-12

The old screens also need the `motion` package, which the new ones do not:
`npm install motion@^12.38.0`.
