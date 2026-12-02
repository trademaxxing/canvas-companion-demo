# Canvas Companion (demo)

**[Try the live demo](https://trademaxxing.github.io/canvas-companion-demo/)** · no sign-up, nothing to install

Canvas Companion is a study app for college students that connects to Canvas, the learning system most schools use. It runs on the student's own computer, turns class files into searchable text, plans study time around work shifts, and shows what each assignment is worth to the final grade.

This repository is a **demo**: a made-up student ("Alex") at a made-up school, with sample classes, grades and notes. It shows the app's screens and lets you click around. The parts that read Canvas and run the AI are not included.

![Today, on a computer](screenshots/desktop-today.png)

## What makes it different

- **It knows your whole class.** It reads your Canvas courses with your own login, including class files and pages that professors link from inside other pages, and turns most PDFs, Word, PowerPoint and Excel files into searchable text you can ask questions about.
- **It plans around your job.** You add your work shifts, and study blocks go into your real free time, earliest deadline first, with a warning when a week won't fit.
- **It shows what matters for your grade.** Open assignments show an estimate of what skipping them would cost your final grade, when Canvas has the grading details. The calculator uses the class's Canvas grading setup (weighted categories, drop-lowest rules), compares its result with Canvas's own number, and answers "what do I need on the final?"
- **It's private and cheap to run.** It runs on your computer and, once you turn on automatic checks, looks at Canvas every 30 minutes during the day. Most checks use no AI at all. AI runs only when there's work for it, like new class files, the morning brief, or a question you ask, and each job goes to the Claude model that fits it, from the cheapest up.
- **It's built not to guilt you.** Missing a day doesn't take away the rewards you've earned, the focus timer caps late-night sessions by default (Cram or Hyperfocus mode turns that off), and a streak freeze can cover a missed day.

Also included: flashcards with spaced repetition (four study modes), a class notebook that cleans up rough notes and photos of the board, a syllabus scan that finds dates missing from the Canvas calendar for you to confirm, office hours checked against your schedule, spoken summaries of class files, and phone access by QR code.

## Screenshots

| Computer | Phone |
|---|---|
| ![This week](screenshots/desktop-week.png) | ![Today on a phone](screenshots/phone-today.png) |
| ![Grades](screenshots/desktop-grades.png) | ![Grades on a phone](screenshots/phone-grades.png) |
| ![Flashcards](screenshots/desktop-flashcards.png) | ![Flashcards on a phone](screenshots/phone-flashcards.png) |
| ![Calendar](screenshots/desktop-calendar.png) | ![Calendar on a phone](screenshots/phone-calendar.png) |
| ![Ask Claude](screenshots/desktop-ask.png) | ![Listen on a phone](screenshots/phone-listen.png) |

## About the demo

- All names, classes, grades and professors are invented.
- "Today" is frozen at the day the demo was recorded, so the plan and due dates line up.
- Ask gives sample answers. In the real app, Claude answers from the student's own course files.
- Nothing you type leaves your browser, and nothing is saved: the demo keeps everything in memory, so reloading the page starts it over. The page only loads its own files, plus its font from Google Fonts. Links to outside sites open like any other link. Dictation is turned off, and read-aloud uses only voices built into your device.

## Built with

Node.js, SQLite, Playwright, and the Claude API through Claude Code. Designed and built with Claude Code as a coding partner.

