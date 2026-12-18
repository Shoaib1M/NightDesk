[![StudyHabitat launch video: Study. Feed the cat.](docs/media/launch.webp)](https://shoaib1m.github.io/StudyHabitat/media/launch.mp4)

*▶ Click the video to watch it with sound. Study data is made up. Music: Sascha Ende, [ende.app](https://ende.app/en) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).*

# StudyHabitat

**[Download for Windows](https://github.com/Shoaib1M/StudyHabitat/releases/latest) · [Website](https://shoaib1m.github.io/StudyHabitat/)**

*Formerly NightDesk. The data folder (`.nightdesk`) and `Nightdesk Backups` keep their old names so nobody loses anything when updating.*

A desktop study companion for Windows: flip clock, Pomodoro focus timer, alarms that take over the screen, study tracking per subject, a calendar, coding contests (Codeforces, LeetCode, AtCoder, CodeChef, GeeksforGeeks), background sounds, a lamp mode for your second monitor, and a pixel pet that is fed by the time you actually study.

Everything runs and is stored locally. The only things that touch the internet are the ones that have to: coding contest lists, new quotes, and (optionally) Google Calendar and Spotify.

![StudyHabitat in 20 seconds](docs/media/demo.gif)

## Features

| | |
|---|---|
| **Clock** | Split-flap clock that really flips (falling flap, bounce, shading, optional click sound) with date, weekday and seconds. Optional quote mode with a library that grows from the internet once a day. |
| **Focus** | Split focus / break Pomodoro (50 / 10 by default, long break every 4 rounds). Pick a subject and the time is logged to it. A mini floating timer stays on top of other apps, and global hotkeys work anywhere: **Ctrl+Alt+F** start/pause, **Ctrl+Alt+M** mini timer, **Ctrl+Alt+N** open StudyHabitat. The optional distraction guard notices YouTube, Instagram, games and other apps you list during a focus block: your pet nudges you and that time is not counted. |
| **Timer / Stopwatch** | Countdown presets and custom times, laps. |
| **Alarm** | Pick the time on spinning iPhone-style wheels (scroll, drag, click or arrow keys) and see "Rings in 7 h 52 min" before you add it. One-off or repeating alarms. A ringing alarm freezes and blurs every monitor with **Snooze** and **Stop**, like a phone. |
| **Study** | Subjects with a daily target you adjust with − / +, today / week / streak / level, a 14-day chart by subject, and side-by-side activity heatmaps for your study time, your GitHub contributions and your Codeforces submissions, plus a leaderboard of your best days. All on one screen. |
| **Exams** | Give each subject an exam date and a chapter checklist with estimated hours (paste a whole syllabus at once). StudyHabitat works out how much to study per day to finish in time, can set it as your daily target, shows the next exam on the clock and in the calendar, and reminds you the day before. |
| **To-do** | A jamboard of post-it notes. Starts as a pipeline (To do → Scheduled → In progress → Done), but sections are yours: add, rename, recolour, resize, move or delete them anywhere on the canvas, and dragging a section brings its notes along. Double-click or pick a colour for a new note, drag notes between sections, give them due dates (shown on the note, in the calendar and as a pet quest on the day). A note dropped in a Done section is finished and earns your pet 5 coins. Zoom with Ctrl + scroll, drag empty space to pan. |
| **Screen time** | While StudyHabitat runs, it notes which app or site is in front (YouTube in Chrome counts as YouTube) and sorts it into Study & work, Browsing, Communication, Entertainment, Social, Games or Other. A donut of the day, hour-by-hour bars, top apps, the last 7 days, a productivity score, app switches, your longest unbroken stretch and a comment from your pet. Pick any date to see that day, years back, together with what you studied. **Week** view adds the week up and compares it with the week before. Click an app to move it to another category or stop tracking it. The gear sets **daily limits** (all screen time, a category or one app: your pet warns you 10 minutes before and tells you when you reach it, nothing is blocked), a **break reminder** after long unbroken screen time and a **bedtime** nudge; late-night hours are marked. Only app and site names are saved, never window titles; idle and locked time is not counted, except while a video or call is in front. |
| **Pet** | A pixel pet with food, energy and happiness. Studying feeds it and earns coins. Daily quests, including one from your real work (the next chapter of your nearest exam, or a Todoist task that is due). A thought bubble shows what it needs (🍖 😴 🧶), so you never have to go and check; click it to see how to help. A shop with 4 pets (cat, dog, bunny, frog), 13 colour palettes and 5 hats, or turn any picture into your own pixel pet. Growth stages, break reminders, a start nudge, confetti for wins. Draggable, and can live on your desktop above other windows, walking along whichever monitor it is on. |
| **Calendar** | Month view with add, edit and delete. Double-click a day to fill it like a sticky note, or pick one of six pastel colours in the day panel; text stays readable on every colour. Local by default; two-way sync with Google Calendar once linked, and Todoist tasks with a due date shown on their day (press **Done** to tick them off in Todoist too). |
| **Notes** | Folders like iOS Notes and Notion-style pages: headings, lists, checklists, quotes and code, tags, a formatting bar, paste or drop images, search, pinning, duplicate, copy as Markdown and Recently Deleted. **Boards**: a free canvas like an easel or whiteboard for research. Paste or drop screenshots, links, PDFs and text anywhere, drag and resize the cards, colour the sticky notes. Images and files are stored next to your data and copied to the Documents backup. |
| **Contests** | Upcoming and running contests from **Codeforces, LeetCode, AtCoder, CodeChef and GeeksforGeeks** in one list, each tagged with its platform. The **Platforms** menu (top right) has a tick for each site: untick one and its contests leave the list, the calendar and the reminders. Codeforces division filters, add-to-calendar, and a reminder 30 minutes before. If a site is down, its last saved contests stay and the list says so. |
| **Lamp** | The whole window as one solid colour with presets, any custom colour and brightness. Made for using a second monitor as a light. |
| **Sounds** | Nine synthesised sounds you can layer: white, pink, brown, study, rain, ocean, cabin, fireplace, binaural focus beats. Spotify now-playing and controls once linked. |

Also: pick which tabs you want (Settings › Tabs; switch off Contests, Lamp or anything you do not use, and choose which heatmaps the Study tab shows), light and dark themes, five accent colours, fullscreen (F11), starts with Windows, and keeps running in the tray when closed so timers, alarms and sounds carry on.

**Easy on the battery.** Nothing on screen animates at 60 frames a second when it does not need to, the window watcher behind screen time and the distraction guard is a tiny compiled loop, and sound lets go of the audio device when it is quiet so the laptop can sleep. With **Battery saver when unplugged** (Settings, on by default) the pet moves less and online lists refresh less often while on battery. Typical use: about 0.1–0.3% of one CPU core, open or in the tray.

## Screenshots

| Focus | Study |
|---|---|
| ![Focus](docs/screenshots/focus.png) | ![Study](docs/screenshots/study.png) |

| Pet and shop | Calendar |
|---|---|
| ![Pet](docs/screenshots/pet.png) | ![Calendar](docs/screenshots/calendar.png) |

| Contests | Sound mixer |
|---|---|
| ![Contests](docs/screenshots/contests.png) | ![Sounds](docs/screenshots/sounds.png) |

| Screen time | Timer |
|---|---|
| ![Screen time](docs/screenshots/screen.png) | ![Timer](docs/screenshots/timer.png) |

Notes:

![Notes](docs/screenshots/notes.png)

The desktop pet: ![Desktop pet](docs/screenshots/desktop-pet.png)

## Download and install (no coding needed)

For Windows 10 / 11.

1. Open the [latest release](https://github.com/Shoaib1M/StudyHabitat/releases/latest) and download **StudyHabitat-Setup-x.y.z.exe** under *Assets*.
2. Double-click it. Windows may show **"Windows protected your PC"** because the app is not code-signed: click **More info → Run anyway**.
3. Pick where to install (the default is fine) and click **Install**. StudyHabitat opens when it is done.
4. Open it any time from the **StudyHabitat icon on the desktop** or the Start menu. To keep it on the taskbar, right-click its taskbar icon while it is open and choose **Pin to taskbar**.

StudyHabitat starts with Windows and keeps running in the tray (by the clock) when you close the window, so timers and alarms still go off. Quit it from the tray icon. Switch start-with-Windows off in Settings.

Your data starts empty and stays on your laptop in `%USERPROFILE%\.nightdesk`, with a daily backup in `Documents\Nightdesk Backups`. Updating or uninstalling (Settings → Apps → StudyHabitat) never deletes it.

### Updates

**From version 1.0.5 on, StudyHabitat updates itself.** It checks GitHub a minute after it starts and every few hours, downloads a new version in the background, and installs it the next time StudyHabitat closes. When an update is ready you also get a **Restart to update** button (top of the window, and in Settings › App & data › Updates, which also has **Check now**). Your data is never touched.

**On 1.0.4 or older:** download the newest **StudyHabitat-Setup** from the [latest release](https://github.com/Shoaib1M/StudyHabitat/releases/latest) once and install it over the old one (do not uninstall first; no need to). Everything you had stays. After that, updates come by themselves.

Google Calendar and Spotify are optional; each person sets up their own (see [Optional accounts](#optional-accounts)). GitHub and Codeforces heatmaps only need your username.

## Making a release (for the repo owner)

The installer is built by GitHub itself ([.github/workflows/release.yml](.github/workflows/release.yml)). Quickest way, from the project folder: bump `"version"` in `package.json`, commit, then

```bash
git tag v1.0.1
git push origin main v1.0.1
```

GitHub builds the installer and creates the release by itself (about 5 minutes, watch the **Actions** tab). Or do it on the website:

1. Push your changes to `main`.
2. On GitHub open **Releases → Draft a new release**.
3. **Choose a tag** → type a new version such as `v1.0.0` (higher than the last one) → **Create new tag on publish**.
4. Give it a title (for example `StudyHabitat 1.0.0`), write what changed, and click **Publish release**.
5. Open the **Actions** tab and wait for *Build installer* to turn green (about 5 minutes). `StudyHabitat-Setup-1.0.0.exe` then appears under the release's *Assets*.
6. Send people the link `https://github.com/Shoaib1M/StudyHabitat/releases/latest`.

To build the installer on your own PC instead: `npm install`, then `npm run dist`. It lands in `dist\`.

### Listing it on winget

After a StudyHabitat release is published, run this on Windows (PowerShell):

```powershell
winget install wingetcreate
wingetcreate new https://github.com/Shoaib1M/StudyHabitat/releases/download/v1.1.0/StudyHabitat-Setup-1.1.0.exe
```

Use `ShoaibMunavary.StudyHabitat` as the package identifier, `StudyHabitat` as the name, `MIT` as the license and `nullsoft` as the installer type. Once Microsoft accepts it, anyone can run `winget install ShoaibMunavary.StudyHabitat`. For later versions use `wingetcreate update`.

## Getting started (from source)

Requires [Node.js](https://nodejs.org) 20 or newer and Windows 10 / 11.

```bash
git clone https://github.com/Shoaib1M/StudyHabitat.git
cd StudyHabitat
npm install
npm start
```

### Install it as an app

```bash
npm run install-app
```

This builds `StudyHabitat.exe`, copies it to `%LOCALAPPDATA%\Programs\StudyHabitat`, creates Desktop and Start Menu shortcuts, and launches it. The app registers itself to start with Windows (switch that off in Settings). To pin it, right-click its taskbar icon while it is open and choose **Pin to taskbar**.

Run the same command again after changing the code to update the installed copy.

## GitHub and Codeforces heatmaps

Type your GitHub username and Codeforces handle into the boxes on the Study tab (or in Settings). No sign-in or key is needed: StudyHabitat reads your public GitHub contribution calendar and your public Codeforces submissions, refreshes them every few hours, and keeps the last copy so the heatmaps still show offline.

## Optional accounts

Nothing here is required. Each is set up once in **Settings** (gear icon), and the credentials are stored encrypted on your PC, never in this repository.

### Google Calendar (two-way sync)

1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a project.
2. **APIs & Services → Library** → enable **Google Calendar API**.
3. **Google Auth Platform** → set up the consent screen as **External** and add your own Gmail under **Audience → Test users**.
4. **Clients → Create client** → application type **Desktop app**.
5. **Branding:** set the home page to your project page (for example the GitHub repo), the privacy policy to [PRIVACY.md](PRIVACY.md) on GitHub, and add `github.com` under Authorized domains. Leave the logo empty (a logo makes Google require a full review).
6. **Audience → Publish app → Confirm.** In *Testing* mode Google signs you out every 7 days; published, the login lasts. When you sign in, Google warns the app is unverified: choose **Advanced → Go to the app** (it is your own app).
7. Paste the Client ID and Client secret into Settings and press **Connect**. They are saved, and if Google ever does sign you out, the Calendar tab shows a one-click **Reconnect**. While the app is still in Testing, StudyHabitat reminds you on day 6 (notification, pet and a Reconnect button); once a login outlives 7 days the reminders stop for good.

### Spotify (now playing and controls)

1. Open [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) and create an app (Web API).
2. Add this exact redirect URI: `http://127.0.0.1:43897/callback`
3. Paste the Client ID into Settings and press **Connect**.

Playback controls need Spotify Premium.

### Todoist (tasks in the calendar and as pet quests)

1. In Todoist open **Settings → Integrations → Developer** and copy your API token.
2. Paste it into **Settings → Accounts → Todoist** and press **Connect**.

Tasks with a due date appear in the calendar; **Done** there completes them in Todoist. The most important task due today (or overdue) becomes a daily pet quest. The token is stored encrypted on your PC and only ever sent to Todoist.

## Shortcuts

| Key | Action |
|---|---|
| `1` – `9` | Switch tab |
| `Space` | Start / pause on Focus, Timer and Stopwatch |
| `←` `→` | Previous / next quote on the Clock |
| `F11` | Fullscreen |
| `Esc` | Close a menu, leave fullscreen |
| `Enter` / `Esc` on a ringing alarm | Snooze / Stop |

## Tests

```bash
npm test
```

Runs the checks in `scripts/smoke*.js` inside the real app window on a throwaway profile: timers, alarms and snooze, calendar edge cases, study statistics, quotes, damaged saved data, the whole pet system, the desktop pet on every connected monitor, contests from every platform and the Platforms menu (from a fixed list, not the internet), power use, and the GitHub / Codeforces heatmaps. `node scripts/power.js` prints how much CPU the app uses in each situation, and `node scripts/power-watcher.js` compares the window watcher with the 1.1.0 one. Some checks need an internet connection. Run one suite with `node scripts/run-tests.js smoke-pet.js`.

## How it is built

Electron with plain HTML, CSS and JavaScript. No framework and no runtime dependencies.

```
main.js            window, tray, start-with-Windows, alarm overlay, desktop pet window, IPC
preload.js         the small API the pages are allowed to call
gcal.js            Google Calendar sign-in (OAuth, PKCE) and API calls
spotify.js         Spotify sign-in (OAuth, PKCE) and playback API
src/
  index.html       the app page
  core.js          helpers, settings, navigation, Settings sheet
  time.js          clock, focus timer, countdown, stopwatch, alarms
  study.js         subjects, study log, statistics
  pet.js           pet care, coins, shop, quests, celebrations, dragging, roaming
  pet-sprite.js    pixel-art drawing shared with the desktop pet
  calendar.js      calendar and coding contests (five platforms)
  sound.js         synthesised sound mixer and Spotify mini player
  lamp.js          lamp mode
  quotes.js        quote mode
  alarm.html       the full-screen "Alarm rang" window
  pet-desktop.html the desktop pet window
scripts/           icon generator, installer, tests
```

Sounds are generated with the Web Audio API and the pet is drawn pixel by pixel on a canvas, so the repository contains no audio or image assets apart from the screenshots and videos above.

## Where your data lives

Everything (subjects, study log, calendar, alarms and snoozes, pet, coins, settings, the focus block in progress) is kept in a local SQLite database, `%USERPROFILE%\.nightdesk\nightdesk.db`. Each change is written to disk the moment it happens (`synchronous=FULL`), so closing the app, ending it in Task Manager, shutting down or losing power does not lose anything.

**Backups, kept forever.** Every day gets its own copy (refreshed every 30 minutes, so it holds how the day ended) in `backups/`, with a second copy in `Documents\Nightdesk Backups` (off the PC too if Documents syncs to OneDrive). Copies older than 3 days are compressed, and each finished month is packed into one file. Consecutive days are nearly identical, so a whole month packs to about the size of a single day. Nothing is thrown away: every day ever saved is still listed under **Restore a day**, and each pack is unpacked and compared byte for byte before the loose copies are removed. Expected size including the Documents copy: about 7 MB after a year, 26 MB after 3 years, 170 MB after 10.

**Checked every week.** Once a week the newest backup is unpacked and run through a full SQLite integrity check. Settings › Your data shows when it was last verified, or a clear warning if a check ever fails. Frozen or crashed windows reload by themselves; every change is already saved, so nothing is lost.

**One folder, whoever starts the app.** Data lives outside AppData on purpose: Windows redirects AppData writes from programs started inside packaged apps (for example a terminal inside the Claude desktop app) to a hidden per-app copy, which would make different launches see different data. The first start of this version moves everything from the old `%APPDATA%\Nightdesk` folder, merging in any such hidden copies, and leaves the originals untouched.

**Self-repair.** If the database is ever damaged, the newest good copy is restored on start. If the whole app data folder is wiped (or you set up a new PC), StudyHabitat finds the copies in Documents and brings everything back.

**Undo.** Settings → Your data → *Restore a day* rolls everything back to any saved day; the state just before the restore is saved too, so a restore can itself be undone.

Errors are written to `%USERPROFILE%\.nightdesk\nightdesk.log`, and a stray error never closes the app. Alarms that come due while the laptop sleeps ring when it wakes (up to an hour late, labelled "missed").

Google and Spotify tokens sit next to the database, encrypted with Windows' own credential protection. You enter them once; both renew themselves.

## Limits worth knowing

- Windows only (the installer, start-with-Windows and the alarm overlay are written for it).
- The installer is not code-signed, so Windows SmartScreen asks once before running it (**More info → Run anyway**).
- Alarms ring only while StudyHabitat is running, including in the tray. They do not wake a sleeping PC, but one missed during sleep rings as soon as it wakes (up to an hour late).
- The leaderboard is personal: it ranks your own best days, not other people.

## License

[MIT](LICENSE)
