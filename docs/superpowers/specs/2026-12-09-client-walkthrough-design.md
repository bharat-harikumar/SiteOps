# SiteOps client walkthrough: design

Date: 2026-12-09

## Why

A new client (construction firm that also takes public road work) is interested in SiteOps but isn't clear what it does. The owner is non-technical. We want them to *see* the app working, then tell us concretely what they need, so we build nothing from vague ideas.

## What it is

One Claude artifact (a single HTML page), published privately; the user sends the link to the client.

It's a **guided tour**: a device frame in the centre, chapters on the side. At each step a highlight plus a one-line hint points at the next thing to tap ("Tap + to record today's work"). The owner taps it (or presses Play to auto-run with an animated finger), the screen changes, and the next hint appears. After each chapter, a short question card asks for concrete input.

## Goals

- The owner understands each part of SiteOps from seeing it, with almost no reading.
- Road-work demo screens show what a road module *could* look like, so the client can confirm or correct it.
- Every chapter ends with specific questions; the answers reach the team.

## Non-goals

- No real app running, no backend, no real data.
- No video file.
- Road work beyond project setup (stretch progress map, daily road entries, quality/safety) is not built now; we only ask about it.

## Anti-goals (failure even if it "works")

- Any real client data appears (names, sites, amounts, people).
- Walls of text: an image plus a paragraph per page.
- Vague questions ("Do you like this?") that give us nothing to build from.
- Screens that look noticeably different from the real app.

## Decisions (made with the user)

- **Screens:** hand-built HTML recreations, as close to the real app as possible: same layout, colours, fonts, icons, components (taken from `app/`, `components/`, `design-system/siteops`).
- **Data:** neutral placeholders: "Site A", "Worker 1", "Material X", round numbers.
- **Frames:** supervisor screens in a phone frame; admin/office screens in a laptop/browser frame.
- **Reader:** the client's owner. Captions are one line, plain words.
- **Road work:** demo of *Road project setup* only, with full add / view / edit / delete. Clearly labelled "Proposed: tell us if this fits".
- **Questions:** 1–3 per chapter. Tap answers (big buttons or multi-select chips) plus an optional "Tell us more" note. Questions are specific to that screen.
- **Getting answers back:** answers saved in the viewer's browser (localStorage) as they go. At the end, a summary screen with:
  - **Send on WhatsApp** to +91 96337 29284 (prefilled `wa.me` message),
  - **Send by email** (prefilled `mailto:`, no fixed address; client picks the recipient),
  - **Copy answers** and **Download** (.txt) as backups.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| Guided tour (hints + tap, optional autoplay) | Feels like a demo video but the owner drives; more build work | **Chosen** |
| Free clickable prototype | Most "real", but a non-technical owner gets lost and misses features | Rejected |
| Auto-playing scenes | Closest to video, but passive; owner can't try things | Rejected |
| Real screenshots from a local scratch DB | Pixel-accurate, but heavier setup; user preferred HTML | Rejected by user |

## Structure

0. **Welcome**: what SiteOps is in one line, how to use the tour (tap the glowing spot, or Play).

**Part 1: On site (supervisor's phone)**
1. Home dashboard: sites at a glance, quick actions.
2. A site: work stages, operations by type (labour, material, machinery, expenses), labour deployed vs target.
3. New daily log: pick category, fill the form, save; the entry appears in the list.
4. Requests: ask the office for resources or raise a field request.
5. Transfers & tools: move tools/material between sites; see what's where.
6. Notifications & profile (short).

**Part 2: In the office (admin, laptop)**
7. Approvals: approve or reject requests.
8. Users: add supervisors, assign sites.
9. Catalog: manage labour types, materials, machinery, units, work stages.
10. Expenses.
11. Analytics.
12. Live feed: what's happening on all sites right now.
13. Data export / backup.
14. Create a new site.

**Part 3: Road work (proposed)**
15. Road project list, then add (name, start/end km chainage, lanes, carriageway width, layers), view, edit, delete.

**Finish**: summary of answers, and send / copy / download.

Exact steps per chapter are the builder's call, following what each real screen actually does.

## Question examples (builder refines per chapter)

- Daily log: "Who records daily work on your sites?" [Site supervisor] [Engineer] [Office staff] [Someone else]. "What do you need to record daily?" chips: [Labour count] [Materials used] [Machines & hours] [Expenses] [Photos] [Weather].
- Approvals: "Who approves material requests?" [Owner] [Project manager] [Accounts] [No approval needed].
- Road setup: "How do you measure road progress?" [By km / chainage] [By metres] [By layer] [By BOQ item]. "Which layers do you lay?" chips: [Earthwork] [Sub-base (GSB)] [Base (WMM)] [Bitumen (DBM/BC)] [Concrete road] [Other]. "What else should a road project track?" chips: [Machinery hours] [Quality tests] [Traffic diversion / safety] [Daily progress map] [Govt. measurement book].
- Every chapter: "Is this useful for your company?" [Yes, need it] [Not needed] [Need changes] + note.

## Builder's calls

- Visual details of the tour shell (chapter rail, hint bubble, progress) in the SiteOps style.
- Number of steps per chapter (aim for 3–6).
- Autoplay timing.
- Keyboard and screen-reader access for the tour controls and question buttons; respects reduced-motion.
- Works on the client's phone (frame scales down; chapters become a top menu).

## Risks

- **Drift from the real app:** recreations must be built from the code, not memory. Cross-check every screen against its component.
- **Phone number is public** in the page to anyone with the link (user accepted).
- **localStorage answers** are lost if the client clears their browser or switches device mid-way; the send button at the end is the real hand-off.
