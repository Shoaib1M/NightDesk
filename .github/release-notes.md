## What's new in 1.1.1

- **More contests:** LeetCode, AtCoder, CodeChef and GeeksforGeeks join Codeforces on the Contests tab, each tagged with its platform. Contests that have already started show as running.
- **Pick your platforms:** the Platforms menu in the top right has a tick for each site. Unticked platforms leave the list, the calendar and the reminders. If a site is down, its last saved contests stay.
- **Much lighter on the battery** (people noticed). The causes, and what changed:
  - The window watcher behind screen time ran a PowerShell loop every second. On a real laptop it used about twice as much CPU as the rest of the app. It is now a small compiled loop that uses almost nothing.
  - The pet bobbed and walked with animations that redrew the screen 60 times a second, even with the window in the tray. It now moves a few frames a second, and not at all when hidden.
  - Sound kept the audio device open after the last sound stopped, which can keep a laptop awake. It now lets go after 8 seconds of quiet.
  - The desktop pet checked the mouse 20 times a second. It now does that only when the mouse is near it.
  - Keep awake no longer holds the PC awake while the window is minimised.
- **Battery saver when unplugged** (Settings, on by default): on battery the pet wanders less and contests and calendars refresh less often. Everything is back to normal when you plug in.
- With the window open the app now uses about 0.1–0.3% of one CPU core, down from about 2%. In the tray it's 0.1–0.2%, down from 2.2%, plus the watcher's 1.3% before.

## What's new in 1.1.0

- **New name: NightDesk is now StudyHabitat.** Same app, same data. Everything you had (study log, notes, pet, settings, backups) stays exactly where it is.
- **Pinned it to the taskbar?** Unpin the old icon and pin StudyHabitat once. The desktop and Start menu shortcuts are replaced for you.

## What's new in 1.0.11

- **Screen time, much more:**
  - **Daily limits** for all screen time, a category (say Entertainment) or one app. Your pet warns you 10 minutes before and tells you when you reach it.
  - **Week view:** the whole week added up, compared with the week before, with your most focused day.
  - **Click any app** to move it to another category (a lecture channel can count as Study) or to stop tracking it.
  - **Break reminder** after an hour of unbroken screen time (look 20 feet away for 20 seconds), and an optional **bedtime** nudge, with late hours marked on the chart.
  - **All apps** list, not just the top six.
- **Fix:** videos and calls kept on screen without touching the mouse now still count (they stopped after 2 minutes).

## What's new in 1.0.10

- **Fix:** clicking the desktop pet could fall through to whatever was behind it, when the pet had walked or appeared under a mouse that wasn't moving. If that was the "Live on my desktop" switch, the pet kept jumping between the desktop and the app. The pet now notices the mouse even when it's still.

## What's new in 1.0.9

- **Timer wheels:** set the timer with iPhone-style hours / minutes / seconds wheels, up to 23 h 59 min. New presets for 1 h, 1 h 30, 2 h and 3 h, and it shows when the timer will end.

## What's new in 1.0.8

- **Fix:** spaces and numbers can be typed in post-its and board notes again (they were being taken as keyboard shortcuts).

## What's new in 1.0.7

- **To-do tab:** a jamboard of post-it notes. Starts as a To do → Scheduled → In progress → Done pipeline, but the sections are yours to add, rename, move, resize and recolour. Drag notes between them, give them due dates (shown in the calendar and as a pet quest), and finishing one in a Done section earns your pet 5 coins.

## What's new in 1.0.6

- **Boards in Notes:** a free canvas for research. Paste or drop screenshots, links, PDFs and text anywhere; drag, resize and colour the cards.
- **Quests from your real work:** the next chapter of your nearest exam, or a Todoist task that is due, earns 30 coins.
- **Thought bubble:** your pet shows what it needs (🍖 😴 🧶). Click it to see how to help.
- **Your own pet:** turn any picture into a pixel pet. Plus a new **Frog** in the shop.
- **Todoist:** tasks with a due date show in the calendar; **Done** ticks them off in Todoist too (Settings → Accounts).

## New install

1. Download **StudyHabitat-Setup-x.y.z.exe** below (under *Assets*).
2. Double-click it. If Windows shows **"Windows protected your PC"**, click **More info → Run anyway** (the app is not code-signed).
3. Click **Install**. StudyHabitat opens, and from then on it's on your desktop and in the Start menu.

## Already have StudyHabitat?

- **1.0.5 or newer:** nothing to do. It updates itself in the background and installs the update next time it closes (or click **Restart to update** when it says one is ready).
- **1.0.4 or older:** download the Setup below and run it **over** your current StudyHabitat. Don't uninstall first. All your data stays, and from then on updates come by themselves.

Your data lives on your laptop in `%USERPROFILE%\.nightdesk` (daily backups in `Documents\Nightdesk Backups`), outside the app folder, so installing, updating or even uninstalling never deletes it.

See the [README](https://github.com/Shoaib1M/StudyHabitat#readme) for features and optional Google Calendar / Spotify setup.
