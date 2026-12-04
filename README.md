# Scratch Quest 🧭

A gamified Scratch course for 6th grade: an adventure map of quests, avatars students design, XP, levels, badges, unlockable items, a shared class map, and a teacher dashboard.

## What's in it

**For students**
- **Quest map**: 22 quests in a tree. Each student's path is **14 quests** (40–45 min each):
  - **Sprite Meadow** (everyone): Hello, Sprite! → Lights, Camera, Events! → Loop-de-Loop (+ paint editor) → If This, Then That → **Power-Up Pack** (toolkit: variables, comparisons, if/else, broadcasts)
  - **Fork 1, choose a path** (2 quests that build one project):
    - 🎮 Games: Score Keeper → Clone Army (*Catch Game*)
    - 📖 Stories: Talking Characters → Scene Changer (*Animated Story*)
    - 📱 Apps: Ask Me Anything → Quiz Builder (*Quiz App*)
  - **Debug Caves** (paths rejoin): Bug Hunters & Code Readers → My Blocks Workshop
  - **Fork 2, same path or a new one**:
    - 🎮 Gravity & Jumping → Level Up! (*Platformer*)
    - 📖 Choose Your Path → Sound & Atmosphere (*Interactive Adventure*)
    - 📱 List Master → Drawing Tools (*Super App*)
  - **Showcase Castle** (rejoin): Playtest & Polish → Capstone Build → Showcase Day (ends with the **Mystery Mission**, a 10-minute independent build that checks transfer)
  - Early finishers can go back and do branches they skipped.
- **Scaffolding fades** in every lesson: early steps show the full script, middle steps are 🧩 block puzzles (the blocks shown shuffled), and later steps are 🎯 build-it-yourself, with **Stuck? Show me** always one tap away. Each code step says which sprite the code goes on and whether it is a ✨ NEW script, an addition, or a 🔁 replacement.
- **🆕 Primer cards**: if a student's path skipped a skill a lesson uses (for example ask/answer for a Games student in List Master), a short primer card appears first. Other students never see it.
- **Accommodations**: Core vs ⭐ Stretch steps, writing frames, solo options for every partner step, picture vocabulary, starter projects for absent students, and per-student settings (core only, auto read-aloud). See `docs/accommodations.md`.
- **Each quest is a one-card-at-a-time player** sized to sit beside Scratch in split screen: a mission card, then one step per card (a one-sentence instruction, a block picture, and "Tell me more" / "Need a hint?" folded away), 2 Quick Check cards, an optional bonus challenge, and a turn-in card. A big **I did it!** button moves to the next card, and progress dots show where you are.
- **📸 Where-to-look screenshots** on 36 steps that send students somewhere in Scratch (Costumes tab, Make a Variable, the Choose a Sprite button, the Extensions button and so on). Each one is a real Scratch 3 editor screenshot with the spot highlighted, and students can tap it to see it bigger.
- **🔊 Read to me** on every card reads it aloud using the browser's built-in voice. It works offline and needs no account; Chrome on Chromebooks has good voices.
- **XP**: step +10 · Quick Check +20 (+10 on the first try) · bonus challenge +50 · finished quest +100 · teacher badge +50. There are 16+ levels with rank titles (Sprite Sprout → Scratch Legend). The course path alone reaches about level 11–12.
- **Avatar builder**: about 60 items. Many unlock by level or by badge (cat ears for Loop Legend, crown for Showcase Star, pets, frames, backgrounds and more).
- **19 automatic badges** plus **4 teacher-awarded badges**: Helping Hand, Creative Spark, Never Give Up, Team Player.
- **Celebrations**: finishing a quest shows a stamped **Quest Complete** screen with up to 3 stars (finished, perfect Quick Check, bonus challenge) and XP and coins that count up. New badges spin in as medals (teacher badges show your note), level-ups get a big level burst listing new unlocks, and purchases flip-reveal the item with a glow in its rarity color. Small moments get small cues: bursts on checked steps and right answers, coins flying to the counter, and an XP bar that fills. Anything a student earns while away (an approved quest, a teacher badge) is celebrated the next time they open the app. Every sound is made in the browser, and the animations turn off for students whose device is set to reduce motion.
- **✋ I'm stuck**: a button in every quest lets a student ask for help quietly, with an optional note. Their screen shows "Help is on the way!" until you mark it helped or they tap "I figured it out".
- **🤔 Confusing? and quest ratings**: students can flag any step or quick check as confusing (with a reason), and rate each quest with five faces for +10 XP.
- **Locked buttons explain themselves**: a button that isn't ready (Turn it in before the checklist is ticked, Buy without enough coins) is grey but clickable. Clicking it buzzes, shakes, and outlines what's missing.
- **Display settings** (the sliders button at the top): language (English or Brazilian Portuguese), text size (Small to Huge), letters (default, Lexend, Lexend wide, Lexend extra wide, Atkinson Hyperlegible, Comic Neue), space between lines, space between letters and words, colors (match the device, light, dark, cream, soft blue, soft green, soft pink), read-aloud speed, stronger contrast, and less movement. Changes preview as the student picks them; Save keeps them and Back to normal clears them. You can also set these for a student on their student page.
- **Brazilian Portuguese**: when a student chooses Português (Brasil), the menus, lesson text, quick checks and hints are shown in Portuguese, block pictures use the official Portuguese block names (so they match a Scratch editor set to Português Brasileiro), and Read to me uses a Portuguese voice. Common words are hand-translated; everything else is machine-translated by Google Translate (built into Apps Script) and saved in the **Translations** tab of your Sheet, where you can correct any line in column D. Names are never sent for translation. Code typed by students and Scratch itself are not translated by the app.
- **Report a bug** (the bug button at the top): students and teachers can describe a problem; the report includes the page, screen size, device and recent errors. Errors on a student's Chromebook are also reported automatically.
- **Block Rush arcade** (Arcade tab): a short original mini-game. Students' avatars catch falling code blocks and dodge bugs, with combos and gold stars, to climb a class leaderboard. Each finished quest earns a **ticket** for a short pass (5 minutes by default), and extra tickets and one-use **power-ups** (Bug Shield, Slow-Mo, Block Magnet, Extra Heart, Double Points) cost coins. High scores unlock three arcade titles for the Character Studio. Only you can open it (see below).
- **Class view**: every classmate's avatar stands on the quest they're working on. There is also a shared **class XP goal** bar, and an optional leaderboard (off by default).

**For you (teacher)**
- **Dashboard** with a progress grid (student × quest) and activity stats.
- **Review queue**: approve a turned-in quest, or send it back with feedback.
- **Pacing gate** per class: "students can work up to quest tier N".
- **Per-student page**: give badges, add bonus XP, reopen a quest, rename, move to another class, remove.
- **Lessons page**: preview every quest with teacher notes, and paste a YouTube, Google Drive, Vimeo or Loom link to put your video overview at the top of any quest.
- **📏 Standards tab**: every lesson is aligned to the **Massachusetts DLCS Framework (2016), grades 6–8**, using the official wording, with a line on how each lesson addresses each standard. The tab shows the share of each class that has finished a lesson covering each standard. Lesson cards and previews show their standards too. There is also a printable summary in `docs/standards-alignment.md`; edit the alignments in `src/standards.js`.
- **Review pop-ups for students**: students check for reviews every 30 seconds while work is waiting (every 3 minutes otherwise, and straight away when they come back to the tab). Approved work shows the celebration with the score and your comment. Sent-back work shows a screen that can't be dismissed, with your feedback and a **Go back to my project** button; it keeps showing, on any device, until the student presses that button (saved with their work), and a red **Fix it now** bar stays on every page until they turn it in again. The Review page lists everyone who was sent back and whether they have seen it. A page left open across an update asks the student to refresh.
- **Save and share comes last**: in quests 1 to 4 and "Blocks of blocks", the save-and-share step now sits after the quick checks and the challenge, right before Turn in (the `wrap` field on a step).
- **Posting that holds up**: posting looks the topic up fresh each time, retries Google's momentary errors (busy, per-minute quota) a few times, treats an old assignment record it can't look at as gone and posts a fresh one, and runs outside the save line students use, so it is not refused while a class is working. If the linked Classroom class is archived, not accepted or unreachable, the message says so. Any quest that still fails is listed with Google's reason and a **Try again** button, and is logged to the bug list. Linking a class to a different Classroom class clears its old assignment records.
- **Change what is already posted**: **Update posted quests…** renames posted assignments with the current label and unit number, files them under the current topic, and can set points and due dates, for the quests you tick. **Replace** on a posted quest deletes it in Classroom and posts a fresh copy (the override for when Google refuses a change). Due dates go to Classroom as 11:59 PM local time and must be today or later; a refusal from Google is explained per quest instead of stopping everything.
- **Due date calendar** (the same idea as Pixel Trail's): under the quest list is a month calendar. Press a quest's chip, then press a day (or drag it there). Outlined chips are planned and get that date when you post; solid chips are already in Classroom, and moving one changes its due date there. **Spread the ticked quests** lays them out from a first date, one or more school days apart, skipping weekends.
- **Due dates on posted quests**: every posted quest shows its due date in a date box; changing it updates the assignment in Classroom right away (clearing it removes the due date).
- **Reposting**: a quest that was already posted can be ticked again. If its assignment was deleted in Classroom it is posted fresh; if it is still there, no copy is made. **Check Classroom** looks at every posted assignment, unlocks the deleted ones, and picks up changes made in Classroom (published, points, due date).
- **Posting defaults and due dates**: the topic, unit number, label, points and publish choice are saved for each class as you type, so the form is filled in the same way next time. Each ticked quest gets its own due date box; "Same due date for all" fills any that are empty. Posted quests show their due date.
- **Focus quests map on the Class Screen**: pick up to 6 focus quests in Set up and the board switches to a map of just those quests (in order, with an "All done!" finish line). Each student stands on the focus quest they are working on; students elsewhere are listed underneath. "Today's quest" and "Whole map" are one tap away.
- **One Dashboard**: the teacher menu is just Dashboard, Review, Lessons and Class Map (Standards, Feedback & bugs, Google Classroom setup and All classes & data are under More). The Dashboard has two sections that open and close and stay the way you left them: **Assignments & grades** (sync roster, post quests with points and a due date each, send grades) and **Class settings** for the class you are looking at.
- **Points that match Classroom**: lesson quests are worth 5 points and project quests (Part 2 of a project, Capstone, Showcase) 15; both numbers can be changed per class on the posting form and are remembered. In the grading view a Score box starts at full points and follows the rubric (each Met adds its share); type over it any time. The score is saved with the approval, shown to the student on the finished quest, and is exactly what Send grades puts in Classroom.
- **Feature Cards** (Cards in the student menu): 32 cards in the style of Scratch's Coding Cards, one feature each (move, score, timer, lives, falling things, levels, title screen, characters talking, choices, buttons, quizzes, lists, pen, music and more), with short steps, the blocks, a difficulty of one to three stars, and a "Level it up" twist. Filter by Game, Story, App or Animation. Build quests (Quest 6 and up) have a Cards button beside the quest. Cards live in `src/cards.js`.
- **Build Kit** (`#/build`, linked from the Capstone quests and the Cards page): the student picks Game, Story, App or Animation and gets a "must have" checklist plus suggested feature cards; they add cards to their build and tick them off as they build them. In the Review queue, a finale quest's rubric starts with that kit's must-haves and shows which features the student built.
- **Unit check-ins and the Growth report** (More → Growth: check-ins; guide in `docs/GROWTH_CHECKINS.md`): a 16-question pre-check and a matched post-check (different questions, same skills and MA DLCS standards, plus an "I don't know yet" choice), opened per class, taken once, graded on the server. The Growth report shows who took each, average start and end, growth for students who took both, a growth goal (80% on the post-check or a set number of points gained), results by standard with Reteach / Review / Solid flags, results by question with the most common wrong answer, standards not on the check-in, standards taught in only one quest, and a student table. **Copy SLG summary** gives a no-names write-up; **Copy student scores** gives a spreadsheet-ready list for your own records.
- **All classes at once**: on the Review page, switch between **This class** and **All classes** to review everything waiting in every class in one run (each card shows the class; the choice is remembered). **Send grades for all classes** sends approved grades to Classroom for every linked class, one class at a time, and shows a results table per class.
- **Fast reviewing**: the Review queue shows one student at a time with the next student's project already loading behind it. Approve (A), Send back (S) or Skip (→) moves on instantly; decisions save together in the background a couple of seconds later (a pill in the corner says "ready to save", "Saving…", then "All saved"), with Undo on each decision until it saves. Leaving the page saves straight away.
- **Quicker clicks everywhere**: ticking a step, teacher settings, badges, bonus XP, reopening and removing a student all update the screen at once and save behind the scenes.
- **Grading view** (Review queue): the student's Scratch project plays right in the page (with links to see inside the code), beside a rubric built from the quest's checklist (Met / Not yet; "Not yet" lines go into the feedback), the quest's MA DLCS standards, and one-tap comment buttons (Great work, Creative, Green flag reset, Share it, Test it, See me, and more).
- **Send grades to Classroom**: on the Google Classroom page (also linked from the Review queue), one button puts the full points on each student's own submission of the assignment Scratch Quest posted, for every quest you approved. Unfinished and waiting work is left blank, so grades you typed yourself are never changed; running it again only sends new grades. Tick "Also return them" to return the work so students see the grade. Google only allows this on assignments Scratch Quest posted (with points, and not a draft).
- **🏫 Google Classroom**: import rosters (students are pre-enrolled, no codes); syncing again adds new students and takes out students who left the Classroom roster (their progress is kept, there is an Undo, and a blank roster or hidden student emails from Google never empty a class); and post quests as Classroom assignments under a "Scratch Quest" topic, each linking straight into its quest.
- **Character Studio and coin shop**: students earn **coins** with their XP (1 coin per 5 XP; spending never lowers XP or level) and spend them on 40+ items across four rarities (Common, Rare, Epic, Legendary): auras, sparkle effects, titles shown under their name, hats, glasses, outfits, pets, backgrounds and frames. They can try anything on, pin a **savings goal** that follows them on the map, and collect everything (a collection counter shows progress). Purchases are checked on the server. Sound effects are made in the browser (no files): students can mute them, and teachers can turn sounds or the shop off per class on the Classes tab. Chance-based "mystery box" purchases are deliberately left out.
- **Help requests**: a doorbell and a red "needs help" card on the Dashboard and the Class Screen show who is stuck, the exact step, and their note. One click on **Helped** clears it. Requests expire after an hour.
- **Feedback tab**: per quest, the average rating, the most-flagged steps with reasons and notes, quick checks missed by 30% or more on the first try, and student comments. **Copy report for Claude** (or Download .md) makes a Markdown report with each lesson's file path and no student names, ready to paste to Claude to improve the lessons. See `docs/sample-feedback-report.md`.
- **Bug reports** (Feedback tab, and the **Bugs** tab of your Sheet): each report shows who, where, what they typed and device details. Mark them fixed, delete them, or **Copy for Claude** to get a no-names Markdown list to paste to Claude.
- **Titles on the Class Screen**: each student's title shows on the race track as a card with an emoji (🔁 Loop Master, 🐞 Bug Hunter…), coloured by how it was won (earned, bought, or won in the arcade). The board picks the best layout that fits without cutting anything off: big avatars with the full card underneath for a small group, one student per row for a medium group, and an emoji badge on each avatar for a full class. Names shrink to fit instead of being cut with "…".
- **Choose the quest on the Class Screen**: the "Showing" menu above the track picks which quest the race track shows (or Auto: where most students are).
- **Two arcade games**: **Block Rush** and **Kart Dash** (a 60-second top-down race: pass rival karts, grab coins, hit boost pads, stay off the grass and out of the oil). Each game has its own leaderboard, and the same tickets, passes and teacher lock cover both.
- **Garage**: six karts bought with coins (Go-Kart is free; Blue Bolt 150, Drift Wing 200, Mud Dozer 250, Rocket Racer 400, Golden Comet 800), each with different speed, steering and boost. Every kart has three parts to upgrade (Engine, Tires, Turbo), three levels each at 40, 80 and 150 coins. The student's own character drives.
- **Arcade is earned**: by default it takes **2 finished quests** to earn a ticket and a ticket costs **100 coins** to buy (set Quests per ticket 1–5 and the price, or 0 so tickets can't be bought). **Rewards**: 1 coin per 100 points (up to 25 a game, 100 a day), one-time coin prizes for score goals (300 to 4,000 points), four arcade badges, and 100/60/30 coins for the top 3 when you start a new round.
- **Quest side column**: on a wide window the quest card has a column on its right with a big **Open Scratch** button, **I'm stuck**, **Words**, and a small card showing this quest's progress and the student's level. On a narrow window (side by side with Scratch) the buttons sit above the card.
- **Test out of a quest**: the five starter quests show "Already know this? Prove it" on the first card. The student answers a harder 5-question test (4 of 5 passes, one try). Passing checks off the steps and quick checks; the student then builds a proof project from a short spec and turns in the link, which you review like any other quest (marked "tested out"). Missing the test costs nothing: the student does the quest the normal way. Earns the Test Ace badge once approved. Turn it off per class in Classes.
- **Quest Wizards** (teacher-controlled): a student who has finished a quest can ask to be a Quest Wizard; only you make someone a Wizard (Dashboard card or the student's page). When a stuck classmate taps "… helped me", the request closes and the help waits on your Dashboard: Award +25 XP or Dismiss. You can also award a help you saw yourself from the student's page. XP, the Quest Wizard badge and the Wizard titles come only from your awards.
- **"Too easy? Level up"**: any step can carry an optional harder twist for fast finishers (the `boost` field in a lesson file). Lesson 1 has one on six steps and a three-level bonus challenge (square, triangle, star).
- **Students keep moving while work waits for review** (on by default, per class on the Classes tab): a turned-in quest opens the next one right away. The 100 XP for finishing, and any badges, still arrive when you approve it. Turn the setting off to make students wait for approval.
- **Quick review from the Class Screen**: a yellow "N to review" button appears when work is waiting. It opens a list with only names, quest titles and project links, with **Approve**, **Send back** (pick one of four short reasons; only that student sees it) and **Approve all**. Approve, Send back and **Helped** take effect on screen instantly and save in the background.
- **Countdown to the end of class**: type when class ends (or pick 10 to 40 minutes) and the Class Screen's clock becomes one big countdown, with "Now 2:18 PM · Class ends 2:55 PM" under it. It turns orange in the last 5 minutes and red at the bell.
- **Pacing (no clicking through)**, set per class on the Classes tab: "I did it!" stays grey until the student has spent a minimum time on the step (10 seconds by default; 0 to 90), an optional tick box ("I did this step in Scratch, and it works") can be required before the button works, quick-check answers pause after a wrong guess (8 seconds by default), and cards must be done in order (dots for cards a student hasn't reached are locked). All three are also enforced on the server, so they can't be skipped from the browser. Teachers previewing as a student are not held back.
- **Idle nudges**: when a student hasn't clicked, typed or scrolled for a while (45 seconds by default; off to 2 minutes), the next thing to do pulses with a short tip: the next quest on the map, the Next button, the quick-check answers, the checklist. On a build step the nudge waits 4 times longer (at least 2 minutes), because students are working in Scratch, and after twice that it points to the hint and "I'm stuck". Any click or mouse movement clears it.
- **Arcade controls** (Dashboard → Arcade): **Locked** (the default), **Earned passes** (students spend a ticket), or **Free play**. Opening it always sets a closing time (15–90 min), so it locks itself after class. Locking ends every pass right away. You can also set the pass length and ticket price, and **start a new leaderboard round** whenever you like. Scores are checked on the server: a run has to be started from the server, and impossible scores are capped.
- **📺 Class Screen** (Dashboard → 📺 Class Screen): a full-screen page to project during work time. It shows the clock, a countdown timer, what to work on, a question to think about, where every team is, recent wins, and who to ask for help. It only shows positive information: no grades, quiz results, or returned work. Set it up with ⚙ (timer, focus quests, question, teams). It refreshes every 20 seconds without flicker.
- **Projector mode**: a full-screen class map with the join code.
- **Cheat-resistant**: XP, unlocks and prerequisites are checked on the server, so students can't change them from the browser console.

## Try the demo

Open `dist/scratch-quest-demo.html` in any browser. Use the bar at the top to switch between **Student** and **Teacher**. The student join code is **DEMO1**. Demo data stays in that browser only.

## Put it online for your class (Google Apps Script + Google Sheets + Classroom, about 15 minutes)

It runs on your school's Google Workspace. Students sign in with their school Google accounts (no new passwords), all data goes into a Google Sheet in **your** Drive, and Google Classroom brings in your rosters. Privacy details are in `docs/privacy.md`.

1. Go to <https://script.google.com> → **New project**. Name it "Scratch Quest".
2. **⚙️ Project Settings** → tick **Show "appsscript.json" manifest file in editor**.
3. Back in the **Editor**, add the files from `dist/apps-script/`. For each one: **+ → Script** or **+ → HTML**, type the name **without** the extension (the editor adds it), paste the **whole** file, and save.
   - `appsscript.json`: replace its contents. This turns on Google Classroom and requests only the permissions in `docs/privacy.md`.
   - Scripts: `Code` (replace the existing one) and `Shared`.
   - HTML: `Index`, `Styles`, `Shots`, `Engine`.
   - The whole project is about 660 KB. Google refuses to save projects that are too big, so lesson content lives only in `Shared`, and the block-picture library loads from jsDelivr (a public code site). If a school filter blocks it, steps show the blocks as text instead. If any file is missing or cut off, the app shows a page saying which one.
4. Choose **setup** in the function dropdown and click **Run**. Approve the permissions. This creates the "Scratch Quest Data" Google Sheet and checks the Classroom connection (see **Execution log**).
5. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone within [your school domain]**. Copy the **Web app URL**.
6. Open the URL. You're the teacher automatically. Go to **🏫 Classroom → Load my Classroom classes → Import** for each period. Students are pre-enrolled, so they don't need a class code.
7. In **🏫 Classroom → Post quests**, tick the first few quests and post them (drafts by default, so you can check them in Classroom first). Each assignment links straight to its quest.
8. Before the course: create the starter projects and class studio listed in `docs/starter-projects.md`.

Students can also join with a class code (Classes tab) if you don't use Classroom.

**Your Sheet:** the **Progress** tab is a readable gradebook (one row per student, ✔ per quest). The other tabs are the app's data, so don't edit the "data" columns.

**Updating later:** edit `src/`, run `node build.js`, re-paste the changed files, then **Deploy → Manage deployments → Edit → Version: New version** (the URL stays the same).

**If Classroom shows an error:** your Google admin may need to allow the Classroom API for Apps Script, or allow this internal app. Everything except the Classroom tab still works without it.

**Developers:** `node tools/validate.js` checks lessons. `node tools/test-apps-script.js` runs the Apps Script server code against a fake Google (Sheets + Classroom) environment, and `node tools/test-apps-script-page.js` loads the assembled web app page in a real browser against that environment.

### Things to check with your district
- Students under 13 need to use Scratch through your **teacher/class Scratch accounts** (or just "show the teacher" instead of a link; the project link is optional unless you turn on "Require a Scratch project link").
- Data never leaves your Google Workspace. It's one Sheet, and you can open it any time. Rows hold a readable summary (XP, level, quests done, current quest). Please don't hand-edit the JSON "data" column.

## Keeping your data safe

- **The app never replaces its data sheet.** If Google is too busy to open the "Scratch Quest Data" spreadsheet, students see a short "Busy… saving your work" note and the page retries by itself. (An earlier version could create a new, empty sheet in that situation, which made classes seem to vanish.)
- **Fewer requests at once.** Google allows about 30 requests at the same moment for the whole class. Each browser now sends one request at a time, retries quietly when Google is busy, keeps the lessons on the device, and stops checking for updates while its tab is in the background.
- **Light requests.** A student's click reads only that student's row (not every student), and the class map is built once and shared for 20 seconds.
- **Unreadable records are never overwritten.** If a saved record can't be read, the app stops that one action with a message instead of saving a blank record over it.
- **Daily backups.** Once a day (set `BACKUP_EVERY_DAYS` at the top of Code.gs), when you open the teacher view, a copy named "Scratch Quest Backup (date)" is saved to your Google Drive. The Classes page lists them and has a **Back up now** button. Delete old ones from Drive whenever you like.
- **If some students are in one data sheet and some in another** (for example the app started a new sheet and a class kept working in it): open **Classes → Your data → Combine with another data sheet**, paste the link to the other sheet, press **Check what it would add**, then **Combine now**. Every class and student from the other sheet is added to the one in use. A student who is in both keeps the best of each quest from either sheet and stays in the class they used most recently. Nothing is removed, the other sheet is only read, a backup copy is made first, and combining the same sheet twice changes nothing.
- **If classes or students are missing:** open **Classes → Your data**. It shows which spreadsheet the app is using and how many students are in it. Under "Reconnect your data sheet", paste the link to the spreadsheet that has your students (search Google Drive for "Scratch Quest Data" and open the one with rows in its Students tab). Nothing is deleted; it only tells the app which sheet to use. Only the owner of the script can do this.
- Without the app: in the Apps Script editor, open **Project Settings → Script properties** and set `DB_ID` to the id of the right spreadsheet (the long code in its link between `/d/` and `/edit`).

The same rules, written so they can be applied to any other Apps Script app, are in `docs/RELIABILITY_GUIDE.md`.

## Editing lessons
Lesson content is in `src/lessons/` (one file per lesson; the format is in `docs/LESSON_SPEC.md`, and `node tools/validate.js` checks it, including that every block is a real Scratch block). Each lesson has: titles, a one-line `mission`, steps (a one-sentence `short` that students see first, plus the fuller `text` behind "Tell me more"), block scripts, quiz questions, challenges and teacher notes. Block pictures use [scratchblocks](https://scratchblocks.github.io) syntax. The tree layout, XP values and badges are in `src/rules.js`, and avatar items are in `src/avatar.js`. Run `node build.js` after editing.

## Files
```
src/lessons/       22 lessons (one file each)
src/primers.js     "New to this?" primer cards
docs/              standards alignment, accommodation plan, starter-project list, lesson spec
tools/validate.js  lesson checker
src/rules.js       quest tree, XP, levels, badges (shared by server + browser)
src/avatar.js      avatar items + SVG drawing (original art)
src/service.js     game logic / API (shared by server + browser demo)
src/api.js         talks to Apps Script, or runs the demo locally
src/app.js         the web app UI
src/styles.css
apps-script/Code.gs  Google Apps Script server + Google Sheets storage
src/shotmap.js     which screenshot goes with which step
shots/             the screenshots (JPEG)
tools/capture-shots.js  re-takes the screenshots from a locally running copy of the Scratch editor (npm package scratch-gui)
build.js           builds dist/
vendor/            scratchblocks (MIT)
```
