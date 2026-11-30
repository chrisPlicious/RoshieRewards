# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React 19 + Vite, backed by Supabase (project "roshie rewards"). Started as the single-file "Rewards" board, converted to React on 2026-11-20, and expanded into **Teacher Rosh Tools** on 2026-11-30.

- **Signed-in teachers** (email + password, Supabase Auth): everything lives in Postgres with row level security so each teacher sees only their own rows: `boards` (Rewards settings + teacher name), `kids` (the student list, including Rewards stars and each student's profile, goals, lesson history, wins and stars per day), `prizes`, `notes`, `lessons` (lesson plans) and `events` (calendar). Prize photos live in the private `prize-photos` storage bucket. Changes save automatically and failed saves retry.
- **Without an account** ("Use without an account"): everything lives in this browser's `localStorage`. The first time that teacher signs in, it moves into their account.
- Client-side routing (`/`, `/rewards`, `/calendar`, `/notes/:id`, `/lessons/:id`, `/students/:id`, `/settings`); `vercel.json` rewrites every path to `index.html`.
- Icons from `lucide-react`. The Rewards board's fonts (Andika, Bagel Fat One) are bundled as local `.woff2` files; the workspace uses the system UI font.

## Users

- **Primary operator: Teacher Rosh, an ESL teacher of young children**, running private and small-group lessons. Uses the workspace to run the lesson (Rewards), plan it (Lesson Planner), keep the week straight (Scheduler), jot things down (Notes) and track each child (Students).
- **Audience of the Rewards board only: the children (ESL learners).** They watch the stars pile up and the wheel spin. Inferred: ages roughly 4–10, many pre-readers, so the board reads through picture, color, number and motion.

## Product Purpose

One all-in-one workspace for teaching: on entering, the teacher lands on a single menu page and picks what to do. Every tool shares one student list, so stars from the Rewards board, lessons from the calendar and the planner, and goals all land on the same student profile. Success = the teacher runs, plans and tracks lessons from one place without retyping anything.

## Positioning

Not a set of separate apps and not a school admin system: a personal teaching desk for one teacher, where the kids' reward board and the teacher's planning tools are connected through the students.

## Operating Context

- The Rewards board is screen-shared on video calls or shown on a classroom screen (big shapes, high contrast); it has a Present mode that hides the workspace chrome.
- The other tools are used by the teacher alone, at a desk, mouse and keyboard, often between lessons; also on a phone.
- 1-on-1 and small groups: up to 8 students on the Rewards board at once; the student list itself can be long.

## Capabilities and Constraints

- Product name: **Teacher Rosh Tools**. Tools: **Rewards**, **Scheduler**, **Notes**, **Lesson Planner**, **Students**.
- **Launcher (`/`)**: the first page after sign-in, a menu of the five tools with a live glance at each; keys 1–5 open a tool.
- **Quick note in every tool**: press **N** (or **Alt+N** while typing) and a sticky note opens over the current tool; it saves itself into Notes, named with the current date (e.g. "November 30, 2026"), and remembers which tool it was written in. Empty notes are discarded.
- **Rewards**: the existing star board and prize wheel, unchanged in behavior and look (see DESIGN.md's Rewards section): star per answer, star goal, Reward time prompt, hidden wheel, photo prizes, free spins, sound, new lesson. Kids on the board are students with "on the board" switched on; taking a kid off the board keeps the student.
- **Scheduler**: general calendar, weeks Monday to Sunday, with three views: Month, Week (hour grid) and **Class list** (the user's requested look from her booking platform: a column per day, each class a row with time and student, a "taught/total (%)" header per day, and "Free / Booked" counts for the week). Events of kind lesson/open slot/meeting/reminder/personal/other with color, all-day, weekly repeat (until a date), students, a linked lesson plan, location/link and notes. An open slot with a student added becomes a lesson. "Mark as taught" (in the event, or one click on a class-list dot) adds the lesson to each student's history. The chosen view is remembered in this browser.
- **Notes**: gallery of notes (pinned first), search and color filter, full-page note editor; pinned notes appear in the sidebar.
- **Lesson Planner**: board by status (Draft / Ready / Taught, drag between columns); each plan has date, level, students, objectives, vocabulary, timed activities (with quick-add), materials, homework, reflection; "Mark as taught" logs it to each student's history; "Add to calendar".
- **Students (CRUD)**: table with search, filters and sort; profile with level, birthday, parent, contact, board switch, color; progress = **goals checklist**, **stars & rewards** (lifetime stars, prizes won, stars per lesson day), and **lesson history** (logged by hand or from the calendar/planner). Deletes offer Undo.
- Ctrl/Cmd+K search palette; Settings page (teacher name, account, backup download, shortcuts).
- Terminology: "students" in the workspace, "kids" on the Rewards board; "stars", "star goal", "claim reward", "prize wheel", "lesson plan", "mark as taught", "quick note".

## Evidence on Hand

None. No logo, brand or real data was provided. The brand mark (a star on a gold square) is authored; demo data used in testing is synthetic.

## Product Principles

1. One student list feeds everything: never ask the teacher to type the same child twice.
2. The menu first: every session starts from the launcher, and every tool is one key or one click away.
3. Capture without leaving: a note is one key press from anywhere and saves itself.
4. The kids' board stays the kids' board: playful and instant, untouched by the workspace's calm.
5. Forgiving by default: everything autosaves, and deletes can be undone.

## Accessibility & Inclusion

Workspace: WCAG AA contrast for text and placeholders, full keyboard support (shortcuts listed in Settings), visible focus, reduced-motion respected. Rewards board: icon-first, large type, high contrast that survives video compression, mutable sound.
