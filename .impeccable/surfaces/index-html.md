---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["src/App.jsx","src/Workspace.jsx"]
---

## Scope and mode

`index.html`: the whole Teacher Rosh Tools app. Mode: Operate for the launcher, Scheduler, Notes, Lesson Planner, Students and Settings. The Rewards board inside the shell stays Experience (kids watch it), in its own craft-paper world scoped under `.rw`.

## Audience, job, constraints

- Teacher Rosh plans, runs and tracks kids' ESL lessons alone; the launcher is the first page after sign-in and the menu of five tools.
- Quick note (N / Alt+N) must work over every tool, including the Rewards board, without stealing its keys.
- Rewards must stay screen-share safe; Present mode hides the chrome.

## Chosen direction

User-pinned canon: "SaaS, like Notion" (asked to sit alongside Notion). Calm document pages on a warm-gray sidebar, one blue accent, Notion's nine muted tones for categories. The user asked to keep the Rewards board's craft-paper design.

## Memorable moment

The sticky note that drops in over any tool on N, titled with today's date, and the launcher where each tool's panel already shows today (who's on the board, what's next, the latest notes).

## Open decisions

- Cloud sync of the new tables has not been tested with a real account yet (verified in guest mode only).
- No dark mode yet.
