# Teacher Rosh Tools

An all-in-one workspace for a kids' English teacher: **Rewards** (one-on-one sessions: pick the star wheel or the no-stars mystery boxes (pick 1 of 3), then the student), **Scheduler**, **Notes**, **Lesson Planner** and **Students** with progress. After signing in you land on a menu page and pick a tool. Press **N** in any tool for a sticky note that saves itself under today's date. React + Vite, with Supabase for teacher accounts.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:5173.

`npm run build` makes a static site in `dist/`. The app uses real URLs (`/students/…`), so the host must serve `index.html` for every path; `vercel.json` already does this on Vercel.

## Supabase

`.env.local` (not committed) points the app at the **roshie rewards** project:

```
VITE_SUPABASE_URL=https://qyefsrxswaudvbynispa.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Copy `.env.example` to `.env.local` on a new machine. Without these values the app still runs, in no-account mode only.

The database schema is in `supabase/migrations/`:

| Table / bucket | Holds |
| --- | --- |
| `boards` | one row per teacher: star goal, free spins, sound, whose turn, teacher name, last reward pick (`reward_game`: wheel or box) |
| `kids` | the student list: name, color, Rewards stars, on-board switch, level, birthday, parent, contact, about, goals, lesson history, prizes won, stars per day, lifetime totals |
| `prizes` | wheel and mystery-box prizes (`kind`): name, picture, color, photo path, order |
| `notes` | notes and quick notes: title, text, color, pinned, where it was written |
| `lessons` | lesson plans: status, date, level, students, objectives, vocabulary, activities, materials, homework, reflection |
| `events` | calendar: kind, color, start/end, all-day, weekly repeat, students, linked lesson plan, location, notes, taught dates |
| `prize-photos` (storage, private) | uploaded prize photos, in a folder per teacher |

Row level security limits every row and photo to the teacher who owns it.

### Auth settings to check in the Supabase dashboard

- **Authentication → URL Configuration**: set *Site URL* to where the app is hosted so the "confirm your email" link comes back to the app.
- **Authentication → Emails**: Supabase's built-in email sender only delivers to members of your Supabase team and is rate limited. Add your own SMTP server, or turn off *Confirm email*.
- **Authentication → Attack Protection**: consider turning on leaked password protection.

## How saving works

- Signed in: every change is written to Supabase shortly after. If the internet drops, the tools keep working, the status shows "Not saved yet", and saving retries until it gets through.
- No account: everything is saved in this browser's `localStorage`. The first time that teacher signs in, it moves into their account.

## Keyboard

`N` quick note (`Alt+N` while typing) · `Ctrl/Cmd+K` search · `Ctrl/Cmd+\` sidebar · `1–5` open a tool from Home · Rewards: `1–8` star, `Shift+1` undo, `Space` claim/spin · Scheduler: `C` new event, `T` today, `M`/`W`/`L` month, week, class list.

## Code map

- `src/Root.jsx`: auth state; `src/Workspace.jsx`: loads and saves everything, routes, global shortcuts.
- `src/pages/`: `Home.jsx` (launcher), `RewardsPage.jsx`, `Calendar.jsx`, `Notes.jsx`, `Lessons.jsx`, `Students.jsx`, `Settings.jsx`.
- `src/ui/`: shell (sidebar, top bar), shared kit (menus, dialog, toasts, student picker), `QuickNote.jsx`, `Palette.jsx`, sign-in.
- `src/App.jsx` + `src/components/`: the Rewards star board, wheel and "Prizes & kids" drawer.
- `src/lib/board.js`: students + Rewards state and rules; `cloud.js`: their Supabase sync. `collections.js`: notes, lesson plans and events (guest + Supabase sync). `students.js`, `dates.js`, `router.jsx`.
- `src/styles/shell.css` + `pages.css`: the workspace design (Notion-style). `rewards.css`: the craft-paper board, scoped under `.rw`.
