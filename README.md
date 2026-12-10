# Arise Typer

An interactive touch-typing academy, speed trainer, analytics dashboard, and 2D/3D typing game suite built with React, TypeScript, Tailwind CSS, and Three.js.

**Live Deployment:** [https://arise-typer-153011184569.asia-east1.run.app](https://arise-typer-153011184569.asia-east1.run.app)  
**GitHub Repository:** [https://github.com/Matheeshkumar368/Arise_Typer](https://github.com/Matheeshkumar368/Arise_Typer)

---

## Features

### 1. Letter-by-Letter Typing Courses (28 Lessons)
- **Progressive Curriculum**: Starts from the home row (`a s d f j k l ;`) and unlocks every letter (`a–z`), bottom punctuation (`, . /`), `Shift` capitals, and number row (`0–9`) one step at a time.
- **3-Stage Drills**: Each lesson progresses through Key Isolation warmup, Unlocked Real Words (strictly using keys learned so far), and Cadence Flow phrases.
- **Live Finger-Guidance Keyboard**: Interactive QWERTY deck highlighting the next expected key, assigned touch-typing finger, home-row bumps (`F` / `J`), and wrong-key flashes.
- **Star Ratings & Coin Rewards**: Tracks best WPM, accuracy, and 1–3 star mastery per lesson.

### 2. Free Typing Trainer & Arise AI Duel
- **Practice Modes**: Letters (`a–z`, `A–Z`, `z–a`, random, mixed), Numbers, Symbols, Custom Paragraph (saved locally), Timed Challenge (`30s`–`180s`), and **Arise AI Typer** head-to-head races.
- **Live Telemetry**: Tracks WPM, RPM, accuracy, peak WPM, errors, and negative-marking score with synthesized Web Audio keystroke feedback.

### 3. 2D & 3D Typing Games
- **Castle Typing War (2D)**: Type words faster than the AI Warlord to launch parabolic, gravity-arced fireballs with shockwaves and particle bursts until the rival castle falls.
- **Meteor Word Defense (2D)**: Lock your plasma turret onto falling word meteors and power-up pods (`Shield`, `Freeze`, `Nova`) before they breach the defense dome.
- **Vector Type 3D (Three.js / WebGL)**: Pilot a 3D striker craft down a cyber runway—type floating words projected above incoming recon drones, energy pillars, and emerald cores to lock on, auto-steer, and fire tracer bolts.

### 4. Key Heat Map & Finger Accuracy Analytics
- **QWERTY Accuracy Heat Map**: Visualizes every key as Strong (`>= 95%`), Moderate (`85–94%`), Weak (`< 85%`), or Untested, with a per-key inspector for hits, misses, average latency (`ms`), and assigned finger.
- **Finger Breakdown & Weak-Key Drills**: Groups accuracy across all 9 touch-typing finger zones and includes a **Practice Weak Keys** button that launches a targeted drill.

### 5. Navigation, Templates & Funny Error Popups
- **Command Palette (`Ctrl+K` / `⌘K`) & Shortcuts (`Alt+1`–`5`)**: Search and jump directly to any view, any of the 28 letter lessons, design templates, or preferences.
- **Switchable Workspace Templates**: Instant theme switching between **Obsidian**, **Phosphor**, and **Aurora**.
- **Funny Error Emoji Popups**: Animated, non-blocking emoji reactions with escalating streak jokes whenever a wrong key is pressed (toggleable in the workspace bar or Settings).

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS v4, Lucide React icons
- **3D & 2D Graphics**: Three.js (WebGL + `RoomEnvironment` PMREM lighting) & HTML5 Canvas 2D
- **Audio & Persistence**: Browser Web Audio API synthesizer & `localStorage`

---

## Getting Started

### Prerequisites
- Node.js 18+ and `npm`

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/Matheeshkumar368/Arise_Typer.git
cd Arise_Typer

# 2. Install dependencies
npm install

# 3. Start the development server (http://localhost:3000)
npm run dev
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `3000` |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Project Structure

```text
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── App.tsx                       # App shell, keyboard shortcuts, template & state wiring
    ├── index.css                     # Tailwind CSS v4, workspace templates, caret & popup keyframes
    ├── types.ts                      # Shared TypeScript interfaces
    ├── data/
    │   └── typingCurriculum.ts       # 28-lesson progressive letter-by-letter curriculum & drill generator
    ├── utils/
    │   ├── funnyErrors.ts            # Funny emoji error popup pub/sub & streak reactions
    │   ├── sound.ts                  # Pure Web Audio API sound effects synthesizer
    │   └── storage.ts                # localStorage helpers for courses, heat map, scores & settings
    └── components/
        ├── Navbar.tsx                # Responsive top navigation bar with keycap hints & mobile drawer
        ├── CommandPalette.tsx        # Ctrl+K / Cmd+K quick launcher
        ├── FunnyErrorPopup.tsx       # Floating emoji reaction popup on typing errors
        ├── WelcomeView.tsx           # Interactive particle hero & suite overview
        ├── TypingCourses.tsx         # 28-lesson course roadmap & finger-guidance keyboard studio
        ├── TypingTrainer.tsx         # 6-mode typing engine & Arise AI race
        ├── GamesHubView.tsx          # Hub for 2D & 3D typing games
        ├── CastleWarGame.tsx         # 2D typing castle siege game
        ├── MeteorWordDefense2D.tsx   # 2D falling-word meteor defense game
        ├── VectorStrike3D.tsx        # Three.js 3D typing combat runner
        ├── ScoresView.tsx            # Key accuracy heat map, finger breakdown & scoreboard
        └── SettingsModal.tsx         # Audio, motion, template & popup preferences
```

---

## Author

Created by **Matheesh Kumar**.
