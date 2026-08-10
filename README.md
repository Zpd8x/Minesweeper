<p align="center">
  <img src="./public/app-icon.svg" width="112" alt="Minesweeper icon">
</p>

<h1 align="center">Minesweeper</h1>

<p align="center">
  A focused, modern web edition of the classic Minesweeper game.
</p>

<p align="center">
  <a href="https://zpd8x.github.io/Minesweeper/"><strong>Play Online</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.1.0-b7f34a?style=flat-square&labelColor=0b0d0c" alt="Version 1.1.0">
  <img src="https://img.shields.io/badge/PWA-installable-b7f34a?style=flat-square&labelColor=0b0d0c" alt="Installable PWA">
  <img src="https://img.shields.io/badge/layout-responsive-b7f34a?style=flat-square&labelColor=0b0d0c" alt="Responsive layout">
  <img src="https://img.shields.io/badge/offline-ready-b7f34a?style=flat-square&labelColor=0b0d0c" alt="Offline ready">
</p>

---

## About

Minesweeper is a responsive browser game built around speed, clarity, and precise controls. The complete interface fits inside the viewport without page scrolling and automatically adapts the board to desktop and mobile screens.

The first move is always safe. Every number reveals how many mines are touching that tile—use the clues, mark dangerous cells, and clear the entire field without triggering a mine.

## Highlights

### Gameplay

- Safe first move with protected surrounding tiles
- Automatic reveal for connected empty areas
- Mine counter and three-digit timer
- All mines remain visible after a loss
- Instant restart without reloading the page
- Win and loss feedback with optional sound effects

### Game modes

- **Beginner:** 9 × 9 board with 10 mines
- **Intermediate:** 16 × 16 board with 40 mines
- **Expert:** 30 × 16 board with 99 mines
- **Custom:** choose the board width, height, and number of mines

### Experience

- Fixed-screen layout with no page scrolling
- Mouse, keyboard, and touch controls
- Long-press support for flags on mobile
- Responsive board sizing for every difficulty
- Reduced-motion accessibility support
- Accessible labels for every board cell

### Progress and installation

- Best time, wins, and games played saved per difficulty
- Statistics stored locally on the device
- Remembered sound preference
- Installable Progressive Web App
- Offline support after the first online load

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Reveal a tile | Left-click or `Enter` | Tap |
| Place or remove a flag | Right-click or `F` | Long-press |
| Navigate the board | Arrow keys | — |
| Enable Flag mode | Flag mode button | Flag mode button |
| Start a new game | Face button | Face button |

## Install as an app

1. Open the [live game](https://zpd8x.github.io/Minesweeper/) in Chrome or Edge.
2. Select **Install** when the button appears in the header.
3. If the button is not visible, open the browser menu and choose **Install Minesweeper**.

The installed version opens in its own window and can work offline after the application files have been cached.

## Run locally

### Requirements

- Node.js 22.13 or newer
- npm

### Setup

```bash
git clone https://github.com/Zpd8x/Minesweeper.git
cd Minesweeper
npm install
npm run dev
```

Open the local address shown in the terminal.

### Production build

```bash
npm run build
npm run preview
```

### Available scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check the TypeScript source |
| `npm run build` | Create the static production build |
| `npm test` | Type-check and build the project |
| `npm run preview` | Preview the production build |

## Publish with GitHub Pages

1. Create a public repository named `Minesweeper`.
2. Upload all files from this project to the repository's `main` branch.
3. Open **Settings → Pages**.
4. Choose **GitHub Actions** under **Build and deployment**.
5. Wait for the **Deploy to GitHub Pages** workflow to finish.

Your game will be available at:

```text
https://zpd8x.github.io/Minesweeper/
```

Every future push to `main` automatically publishes the newest version. The workflow also detects a different repository name automatically.

## Project structure

```text
Minesweeper/
├── .github/workflows/
│   └── deploy-pages.yml     # Automatic GitHub Pages deployment
├── src/
│   ├── App.tsx              # Game logic and interface
│   ├── main.tsx             # React entry point
│   └── styles.css           # Layout, theme, and responsive rules
├── public/
│   ├── app-icon.svg         # Vector application icon
│   ├── icon-192.png         # PWA icon
│   ├── icon-512.png         # PWA maskable icon
│   ├── manifest.webmanifest # Installation metadata
│   └── sw.js                # Offline service worker
├── index.html
├── package.json
├── vite.config.ts
└── README.md
```

## Technology

- React 19
- TypeScript
- Tailwind CSS 4
- Vite 8
- Web Audio API
- Service Worker and Web App Manifest
- Local Storage

## Privacy

The game does not require an account. Scores, statistics, and preferences are stored locally in the browser and are not uploaded to a server.

## Release

### v1.1.0

- Automatic GitHub Pages deployment with GitHub Actions
- Repository-aware asset, PWA, and offline paths
- Clean static Vite build with no server required
- Preserved all v1.0.0 gameplay and fixed-screen features

### v1.0.0

- Complete classic Minesweeper gameplay
- Four difficulty modes including Custom
- Responsive fixed-screen interface
- Local statistics and best times
- Optional sound effects
- PWA installation and offline support
- Keyboard, mouse, and touch accessibility

## Author

Created by **ZPD8X**.

<p align="center">
  <strong>Think twice. Click once.</strong>
</p>
