# Site progress from a stage checklist: design

Date: 2026-12-27 · Owner: Bharat Harikumar · Size: medium (one new table, two endpoints, five screens) · Status: approved by the owner

## Why
The client opens a site to see **how much of the work is finished**. Today that figure is a number an admin would have to type, so it is 0% on every live site. The app should work it out while people log work as usual.

## What was found in the live data
- Entries show what was worked on, never what is finished, so one new fact is needed: "this stage is finished".
- One site uses the work stages properly, with several running at once. The other sites log almost everything under "Other", so they have no stages to measure yet.
- All sites have an empty phase as well as an empty progress.

## Approaches
| | Good | Weak |
|---|---|---|
| **Stage checklist (chosen by the owner)** | Records exactly what is asked; one tap per stage; the client can see why it says 60% | Every stage counts the same |
| Planned amounts | Moves a little every day | Needs the most typing; using the planned amount is not the same as finishing |
| Ask the supervisor each week | Simplest; fits any job | Still a guess |

## Decided by the owner
- Tick the job's stages once.
- Mark a stage finished while logging, with one optional switch.
- Entries mark a stage as started by themselves.
- A site without stages shows its status, not 0%.

## How it works

**Progress = finished stages ÷ stages on the site's list, as a whole number.** Started stages do not count until finished. A site marked Completed shows 100%.

**1. Site page.** The ring opens the checklist.

```
        Progress                         Progress
          60%                          In progress
   Now: Plastering                 [ Choose the stages ]
9 of 15 stages finished  >          (site with no list yet)
```

"Now" is the unfinished stage on the list with the latest entry.

**2. Work stages page** (exists today and shows cost per stage). Each stage on the list also shows its state. Tap it to mark it finished or open it again.

```
Work stages                    [ Choose stages ]
✓ GF Roof Level     finished 11 Oct      ₹2,40,000
● Plastering        working, last today  ₹1,99,100
● FF Roof Level     no entries for 3 weeks. Finished?  [Yes]
○ Compound Wall     not started

Also logged, not on the list:  Parapet work  [Add]
```

"Finished?" appears when a started stage has had no entry for 14 days while the site has newer ones. It never finishes a stage by itself.

**3. Choose stages** (a sheet). The Work Stage list from the catalog, without "Other", as tick rows. The first time, stages that already have entries are ticked. "Add a stage" adds one to the catalog, as the entry form does today. This is how a small job gets steps such as "Tiles laid" and "Grouting".

**4. New site.** After it is created, the site page opens with "Choose the stages" in the ring. Nothing extra is required to create a site.

**5. Entry form** (labour, material, machinery, expense). Under Work stage, only when the chosen stage is on the site's list:

```
Work stage   [ Plastering        v ]
( ) Plastering is finished
```

- In the Work stage dropdown, the site's own stages come first.
- If the stage is already finished, the switch is on and says "Finished 3 December". Logging more work on it does not open it again; turning the switch off does.
- The switch works the same when editing an entry.
- The entry is saved first. If only the second save fails, the app says "Entry saved, but Plastering was not marked finished", and it can be done on the Work stages page.

**6. Home.** The site rows and the last-updated card use the new figure, or show only the status when there is no list.

**7. Edit site and New site.** The Progress and Phase boxes go away; both now come from the checklist.

## Sites that already exist
Nothing is filled in by the release itself. Until someone confirms a list, a site shows its status, as a new one does.

The first time "Choose the stages" is opened on a site with entries, the app has done most of the work:

```
Choose the stages                    Finished?
[x] Basement Level     last 31 Aug     [x]
[x] Plastering         last today      [ ]
[ ] Brick Level        not used yet
[ + Add a stage ]

                                      [ Save ]
```

Saving a first list always asks one thing, so a list of only started work cannot pass as the whole job:

```
13 of 15 finished. This site will show 87%.
Is any work still to come that is not on this list?
[ Yes, add it ]   [ No, this is everything ]
```

**The card.** A site without a list shows a card to admins at the top of its page until it is settled: **Choose the stages**, **This job has no stages** (settled for good; the site shows its status), or **Later** (closes it until the site is next opened). No one-time job is needed: a site with neither a list nor "no stages" is unsettled. New sites get the same card. "Choose stages" on the Work stages page can always undo "no stages".

- A stage with entries is ticked. One quiet for 14 days while the site has newer entries is also marked finished, dated by its last entry.
- These are suggestions: nothing counts until Save. Everything on the screen can be changed.
- A site whose entries are nearly all "Other" gets few or no ticks. It can add its own steps or stay without a list.

## Rules
- An admin, or the site's own supervisor, can choose stages and mark them finished. This is the same rule as logging entries.
- Taking a stage off the list never touches its entries or costs. If it was finished, that is forgotten, so the app asks first.
- When the last stage is finished, an admin is offered "Mark the site completed". It is not done automatically.
- Renaming or merging a stage in the catalog moves it on every site's list. If a merge leaves two on one list, they become one, finished only if both were.
- A stage deactivated in the catalog stays on lists that have it. One that is on any site's list cannot be deleted, only deactivated, the same as one with entries.
- Incidents have no stage and no switch.

## Without signal
The entry is kept on the phone as today, and so is "finished". They are two separate saves, so entry saving itself does not change. A kept "finished" is ignored if someone changed that stage after it was tapped.

## Data
New table `site_stages`: site, stage name (100), finished date (empty until finished), who changed it last, when. One row per site and stage. The name is stored as entries store it. Order comes from the catalog.

- `PUT /api/sites/{id}/stage-list`: the full list of stage names. Rows that stay keep their finished date.
- `POST /api/sites/{id}/stage-finished`: stage, finished or not, finished date. One kept without signal also says when it was kept (`X-Kept-At`), so only late saves are compared with later changes and a phone clock that is slightly off never blocks a normal tap.
- Started, last entry and "Now" are read from entries, never stored.
- Pages read the list on the server with the rest of their data; the entry form gets its site's list with the page.
- Home reads the counts for all its sites in one query.
- One new yes/no column on `sites` for "This job has no stages".
- `sites.current_progress` and `current_phase` stay in the database unused. All are empty.

The migration also turns on row-level security with the usual two rules. The table joins the CSV export and the backup and restore. **The migration must be applied before the code is deployed**, because backup reads every table.

## Not included
- Sizes or weights per stage. Every stage counts the same for now.
- Percentages inside a stage, planned dates, and alerts for late work.
- Progress over time as a chart.

## What would make it a failure
- It needs more than one extra tap while logging.
- It says a number nobody can explain.
- It shows 0% on a job where work is clearly going on but no stages were chosen.

## Tests
- Unit: the figure (no list, none finished, some, all, Completed), "Now", the 14-day question, a merge that joins two stages.
- API: who may change what, archived sites, unknown stages, a late kept save.
- Browser: choose stages, finish one while logging, see the figure change on the site and Home, open it again, and the same without signal.

## Calls made here, for the owner to check
1. Started stages count as 0, not half, because the question is what is finished.
2. "Now" replaces the typed phase.
3. Small jobs use the same shared stage list, so a step added for one job can be picked on others.
4. The app asks about quiet stages after 14 days.
