"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type DifficultyKey = "beginner" | "intermediate" | "expert" | "custom";
type PresetDifficultyKey = Exclude<DifficultyKey, "custom">;
type GameStatus = "ready" | "playing" | "won" | "lost";
type SoundEffect = "reveal" | "flag" | "win" | "lose";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type DifficultyStats = {
  played: number;
  wins: number;
  bestTime: number | null;
};

type GameStats = Record<DifficultyKey, DifficultyStats>;

type Cell = {
  row: number;
  col: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacentMines: number;
  exploded: boolean;
};

type Difficulty = {
  label: string;
  shortLabel: string;
  rows: number;
  cols: number;
  mines: number;
};

const DIFFICULTIES: Record<PresetDifficultyKey, Difficulty> = {
  beginner: {
    label: "Beginner",
    shortLabel: "9 × 9",
    rows: 9,
    cols: 9,
    mines: 10,
  },
  intermediate: {
    label: "Intermediate",
    shortLabel: "16 × 16",
    rows: 16,
    cols: 16,
    mines: 40,
  },
  expert: {
    label: "Expert",
    shortLabel: "30 × 16",
    rows: 16,
    cols: 30,
    mines: 99,
  },
};

const DIFFICULTY_ORDER: DifficultyKey[] = [
  "beginner",
  "intermediate",
  "expert",
  "custom",
];

const DEFAULT_CUSTOM_DIFFICULTY: Difficulty = {
  label: "Custom",
  shortLabel: "18 × 12",
  rows: 12,
  cols: 18,
  mines: 36,
};

const NUMBER_CLASSES = [
  "",
  "number-one",
  "number-two",
  "number-three",
  "number-four",
  "number-five",
  "number-six",
  "number-seven",
  "number-eight",
];

const STATS_STORAGE_KEY = "minesweeper-game-stats-v1";
const SOUND_STORAGE_KEY = "minesweeper-sound-enabled-v1";

function makeEmptyStats(): GameStats {
  return {
    beginner: { played: 0, wins: 0, bestTime: null },
    intermediate: { played: 0, wins: 0, bestTime: null },
    expert: { played: 0, wins: 0, bestTime: null },
    custom: { played: 0, wins: 0, bestTime: null },
  };
}

function makeEmptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacentMines: 0,
      exploded: false,
    })),
  );
}

function neighbors(row: number, col: number, rows: number, cols: number) {
  const result: Array<[number, number]> = [];

  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let colOffset = -1; colOffset <= 1; colOffset += 1) {
      if (rowOffset === 0 && colOffset === 0) continue;
      const nextRow = row + rowOffset;
      const nextCol = col + colOffset;
      if (nextRow >= 0 && nextRow < rows && nextCol >= 0 && nextCol < cols) {
        result.push([nextRow, nextCol]);
      }
    }
  }

  return result;
}

function plantMines(
  board: Cell[][],
  mineCount: number,
  safeRow: number,
  safeCol: number,
) {
  const rows = board.length;
  const cols = board[0].length;
  const forbidden = new Set<string>([
    `${safeRow}:${safeCol}`,
    ...neighbors(safeRow, safeCol, rows, cols).map(
      ([row, col]) => `${row}:${col}`,
    ),
  ]);
  const candidates: Array<[number, number]> = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!forbidden.has(`${row}:${col}`)) candidates.push([row, col]);
    }
  }

  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [candidates[index], candidates[randomIndex]] = [
      candidates[randomIndex],
      candidates[index],
    ];
  }

  const nextBoard = board.map((row) => row.map((cell) => ({ ...cell })));
  candidates.slice(0, mineCount).forEach(([row, col]) => {
    nextBoard[row][col].isMine = true;
  });

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      nextBoard[row][col].adjacentMines = neighbors(row, col, rows, cols).filter(
        ([neighborRow, neighborCol]) =>
          nextBoard[neighborRow][neighborCol].isMine,
      ).length;
    }
  }

  return nextBoard;
}

function revealArea(board: Cell[][], startRow: number, startCol: number) {
  const rows = board.length;
  const cols = board[0].length;
  const nextBoard = board.map((row) => row.map((cell) => ({ ...cell })));
  const queue: Array<[number, number]> = [[startRow, startCol]];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const [row, col] = queue.shift()!;
    const key = `${row}:${col}`;
    if (visited.has(key)) continue;
    visited.add(key);

    const cell = nextBoard[row][col];
    if (cell.isFlagged || cell.isRevealed || cell.isMine) continue;
    cell.isRevealed = true;

    if (cell.adjacentMines === 0) {
      neighbors(row, col, rows, cols).forEach(([neighborRow, neighborCol]) => {
        if (!visited.has(`${neighborRow}:${neighborCol}`)) {
          queue.push([neighborRow, neighborCol]);
        }
      });
    }
  }

  return nextBoard;
}

function hasWon(board: Cell[][]) {
  return board.every((row) =>
    row.every((cell) => cell.isMine || cell.isRevealed),
  );
}

function formatCounter(value: number) {
  const safeValue = Math.max(-99, Math.min(999, value));
  return safeValue < 0
    ? `-${Math.abs(safeValue).toString().padStart(2, "0")}`
    : safeValue.toString().padStart(3, "0");
}

function MineIcon({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? "mine-icon mine-icon-small" : "mine-icon"} aria-hidden="true">
      <span className="mine-core" />
    </span>
  );
}

function FlagIcon() {
  return (
    <span className="flag-icon" aria-hidden="true">
      <span className="flag-cloth" />
      <span className="flag-pole" />
    </span>
  );
}

function SoundIcon({ muted = false }: { muted?: boolean }) {
  return (
    <span className={muted ? "sound-icon muted" : "sound-icon"} aria-hidden="true">
      <span className="speaker-cone" />
      <span className="sound-wave sound-wave-one" />
      <span className="sound-wave sound-wave-two" />
    </span>
  );
}

export default function Home() {
  const [difficultyKey, setDifficultyKey] =
    useState<DifficultyKey>("beginner");
  const [customDifficulty, setCustomDifficulty] = useState(
    DEFAULT_CUSTOM_DIFFICULTY,
  );
  const [customDraft, setCustomDraft] = useState(DEFAULT_CUSTOM_DIFFICULTY);
  const [customPanelOpen, setCustomPanelOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);
  const difficulty =
    difficultyKey === "custom" ? customDifficulty : DIFFICULTIES[difficultyKey];
  const [board, setBoard] = useState(() =>
    makeEmptyBoard(difficulty.rows, difficulty.cols),
  );
  const [status, setStatus] = useState<GameStatus>("ready");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [focusedCell, setFocusedCell] = useState({ row: 0, col: 0 });
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });
  const [stats, setStats] = useState<GameStats>(makeEmptyStats);
  const boardFrameRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);
  const resultRecorded = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  const flaggedCount = useMemo(
    () => board.flat().filter((cell) => cell.isFlagged).length,
    [board],
  );
  const minesLeft = difficulty.mines - flaggedCount;
  const activeStats = stats[difficultyKey];

  const resetGame = useCallback(
    (
      nextDifficultyKey: DifficultyKey = difficultyKey,
      nextCustomDifficulty: Difficulty = customDifficulty,
    ) => {
      const nextDifficulty =
        nextDifficultyKey === "custom"
          ? nextCustomDifficulty
          : DIFFICULTIES[nextDifficultyKey];
      setBoard(makeEmptyBoard(nextDifficulty.rows, nextDifficulty.cols));
      setStatus("ready");
      setElapsedSeconds(0);
      setFlagMode(false);
      setFocusedCell({ row: 0, col: 0 });
      resultRecorded.current = false;
      cellRefs.current = [];
    },
    [customDifficulty, difficultyKey],
  );

  useEffect(() => {
    if (status !== "playing") return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => Math.min(999, current + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    const loadStats = () => {
      try {
        const storedStats = window.localStorage.getItem(STATS_STORAGE_KEY);
        if (!storedStats) return;
        const parsedStats = JSON.parse(storedStats) as Partial<GameStats>;
        const fallback = makeEmptyStats();
        setStats({
          beginner: { ...fallback.beginner, ...parsedStats.beginner },
          intermediate: { ...fallback.intermediate, ...parsedStats.intermediate },
          expert: { ...fallback.expert, ...parsedStats.expert },
          custom: { ...fallback.custom, ...parsedStats.custom },
        });
      } catch {
        setStats(makeEmptyStats());
      }
    };

    const loadTimer = window.setTimeout(loadStats, 0);
    return () => window.clearTimeout(loadTimer);
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register(new URL("sw.js", document.baseURI));
    }

    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const clearInstallPrompt = () => setInstallPrompt(null);

    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", clearInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", clearInstallPrompt);
    };
  }, []);

  useEffect(() => {
    if (!customPanelOpen) return;
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCustomPanelOpen(false);
    };
    window.addEventListener("keydown", closeWithEscape);
    return () => window.removeEventListener("keydown", closeWithEscape);
  }, [customPanelOpen]);

  useEffect(() => {
    const loadSoundPreference = () => {
      try {
        const storedPreference = window.localStorage.getItem(SOUND_STORAGE_KEY);
        if (storedPreference !== null) {
          setSoundEnabled(storedPreference === "true");
        }
      } catch {
        setSoundEnabled(true);
      }
    };

    const loadTimer = window.setTimeout(loadSoundPreference, 0);
    return () => window.clearTimeout(loadTimer);
  }, []);

  useEffect(() => {
    if ((status !== "won" && status !== "lost") || resultRecorded.current) {
      return;
    }

    resultRecorded.current = true;
    setStats((currentStats) => {
      const currentDifficultyStats = currentStats[difficultyKey];
      const nextDifficultyStats: DifficultyStats = {
        played: currentDifficultyStats.played + 1,
        wins: currentDifficultyStats.wins + (status === "won" ? 1 : 0),
        bestTime:
          status === "won" &&
          (currentDifficultyStats.bestTime === null ||
            elapsedSeconds < currentDifficultyStats.bestTime)
            ? elapsedSeconds
            : currentDifficultyStats.bestTime,
      };
      const nextStats = {
        ...currentStats,
        [difficultyKey]: nextDifficultyStats,
      };

      try {
        window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(nextStats));
      } catch {
        // The game remains fully playable when local storage is unavailable.
      }

      return nextStats;
    });
  }, [difficultyKey, elapsedSeconds, status]);

  useEffect(() => {
    const frame = boardFrameRef.current;
    if (!frame) return;

    const fitBoard = () => {
      const styles = window.getComputedStyle(frame);
      const horizontalPadding =
        Number.parseFloat(styles.paddingLeft) +
        Number.parseFloat(styles.paddingRight);
      const verticalPadding =
        Number.parseFloat(styles.paddingTop) +
        Number.parseFloat(styles.paddingBottom);
      const availableWidth = Math.max(1, frame.clientWidth - horizontalPadding);
      const availableHeight = Math.max(1, frame.clientHeight - verticalPadding);
      const cellSize = Math.max(
        1,
        Math.floor(
          Math.min(
            availableWidth / difficulty.cols,
            availableHeight / difficulty.rows,
          ),
        ),
      );

      setBoardSize({
        width: cellSize * difficulty.cols,
        height: cellSize * difficulty.rows,
      });
    };

    fitBoard();
    const observer = new ResizeObserver(fitBoard);
    observer.observe(frame);
    window.addEventListener("resize", fitBoard);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fitBoard);
    };
  }, [difficulty.cols, difficulty.rows]);

  const playSound = useCallback(
    (effect: SoundEffect) => {
      if (!soundEnabled) return;

      try {
        const audioContext =
          audioContextRef.current ?? new window.AudioContext();
        audioContextRef.current = audioContext;
        if (audioContext.state === "suspended") {
          void audioContext.resume();
        }

        const now = audioContext.currentTime;
        const addTone = (
          frequency: number,
          delay: number,
          duration: number,
          type: OscillatorType = "square",
          volume = 0.035,
          endFrequency?: number,
        ) => {
          const oscillator = audioContext.createOscillator();
          const gain = audioContext.createGain();
          oscillator.type = type;
          oscillator.frequency.setValueAtTime(frequency, now + delay);
          if (endFrequency) {
            oscillator.frequency.exponentialRampToValueAtTime(
              endFrequency,
              now + delay + duration,
            );
          }
          gain.gain.setValueAtTime(0.0001, now + delay);
          gain.gain.exponentialRampToValueAtTime(volume, now + delay + 0.008);
          gain.gain.exponentialRampToValueAtTime(
            0.0001,
            now + delay + duration,
          );
          oscillator.connect(gain);
          gain.connect(audioContext.destination);
          oscillator.start(now + delay);
          oscillator.stop(now + delay + duration + 0.02);
        };

        if (effect === "reveal") {
          addTone(190, 0, 0.035, "square", 0.018);
        } else if (effect === "flag") {
          addTone(430, 0, 0.045, "square", 0.025);
          addTone(620, 0.045, 0.045, "square", 0.02);
        } else if (effect === "win") {
          addTone(392, 0, 0.11, "triangle", 0.04);
          addTone(523, 0.11, 0.11, "triangle", 0.04);
          addTone(659, 0.22, 0.18, "triangle", 0.045);
        } else {
          addTone(170, 0, 0.34, "sawtooth", 0.055, 45);
          addTone(82, 0.05, 0.3, "square", 0.025, 35);
        }
      } catch {
        // Sound is optional; gameplay continues if audio is unavailable.
      }
    },
    [soundEnabled],
  );

  const selectDifficulty = (key: DifficultyKey) => {
    if (key === "custom") {
      setCustomDraft(customDifficulty);
      setCustomPanelOpen(true);
      return;
    }
    setDifficultyKey(key);
    resetGame(key);
    playSound("reveal");
  };

  const updateCustomDraft = (
    field: "rows" | "cols" | "mines",
    value: number,
  ) => {
    setCustomDraft((current) => {
      const next = { ...current, [field]: value };
      const maximumMines = Math.max(1, next.rows * next.cols - 9);
      next.mines = Math.min(next.mines, maximumMines);
      next.shortLabel = `${next.cols} × ${next.rows}`;
      return next;
    });
  };

  const applyCustomDifficulty = () => {
    const maximumMines = Math.max(
      1,
      customDraft.rows * customDraft.cols - 9,
    );
    const nextCustomDifficulty = {
      ...customDraft,
      mines: Math.min(customDraft.mines, maximumMines),
      shortLabel: `${customDraft.cols} × ${customDraft.rows}`,
    };
    setCustomDifficulty(nextCustomDifficulty);
    setDifficultyKey("custom");
    resetGame("custom", nextCustomDifficulty);
    setCustomPanelOpen(false);
    playSound("reveal");
  };

  const toggleSound = () => {
    const nextValue = !soundEnabled;
    setSoundEnabled(nextValue);
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, String(nextValue));
    } catch {
      // The toggle still works for this session without local storage.
    }
  };

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const revealCell = (row: number, col: number) => {
    if (status === "won" || status === "lost") return;

    let workingBoard = board;
    if (status === "ready") {
      workingBoard = plantMines(board, difficulty.mines, row, col);
      setStatus("playing");
    }

    const target = workingBoard[row][col];
    if (target.isFlagged || target.isRevealed) return;

    if (target.isMine) {
      const lostBoard = workingBoard.map((boardRow) =>
        boardRow.map((cell) => ({
          ...cell,
          isRevealed: cell.isMine ? true : cell.isRevealed,
          exploded: cell.row === row && cell.col === col,
        })),
      );
      setBoard(lostBoard);
      setStatus("lost");
      playSound("lose");
      return;
    }

    const revealedBoard = revealArea(workingBoard, row, col);
    if (hasWon(revealedBoard)) {
      setBoard(
        revealedBoard.map((boardRow) =>
          boardRow.map((cell) =>
            cell.isMine ? { ...cell, isFlagged: true } : cell,
          ),
        ),
      );
      setStatus("won");
      playSound("win");
    } else {
      setBoard(revealedBoard);
      playSound("reveal");
    }
  };

  const toggleFlag = (row: number, col: number) => {
    if (status === "won" || status === "lost") return;
    const target = board[row][col];
    if (target.isRevealed) return;

    playSound("flag");

    setBoard((currentBoard) =>
      currentBoard.map((boardRow, rowIndex) =>
        boardRow.map((cell, colIndex) =>
          rowIndex === row && colIndex === col
            ? { ...cell, isFlagged: !cell.isFlagged }
            : cell,
        ),
      ),
    );
  };

  const handleCellAction = (row: number, col: number) => {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      return;
    }
    if (flagMode) toggleFlag(row, col);
    else revealCell(row, col);
  };

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    row: number,
    col: number,
  ) => {
    let nextRow = row;
    let nextCol = col;

    if (event.key === "ArrowUp") nextRow = Math.max(0, row - 1);
    else if (event.key === "ArrowDown")
      nextRow = Math.min(difficulty.rows - 1, row + 1);
    else if (event.key === "ArrowLeft") nextCol = Math.max(0, col - 1);
    else if (event.key === "ArrowRight")
      nextCol = Math.min(difficulty.cols - 1, col + 1);
    else if (event.key.toLowerCase() === "f") {
      event.preventDefault();
      toggleFlag(row, col);
      return;
    } else {
      return;
    }

    event.preventDefault();
    setFocusedCell({ row: nextRow, col: nextCol });
    cellRefs.current[nextRow * difficulty.cols + nextCol]?.focus();
  };

  const startLongPress = (row: number, col: number) => {
    longPressTriggered.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      toggleFlag(row, col);
    }, 480);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
  };

  const statusText = {
    ready: "Pick a tile to begin",
    playing: "Field is active",
    won: "Field cleared",
    lost: "Mine triggered",
  }[status];

  return (
    <main className="app-shell">
      <header className="site-header">
        <a className="brand" href="#game" aria-label="Minesweeper home">
          <span className="brand-mark">
            <MineIcon small />
          </span>
          <span>MINESWEEPER</span>
          <span className="brand-version">V1.1</span>
        </a>
        <div className="header-actions">
          {installPrompt && (
            <button
              className="install-button"
              type="button"
              onClick={() => void installApp()}
            >
              <span className="install-icon" aria-hidden="true" />
              <span>INSTALL</span>
            </button>
          )}
          <button
            className={soundEnabled ? "sound-toggle active" : "sound-toggle"}
            type="button"
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            aria-pressed={soundEnabled}
            onClick={toggleSound}
            title={soundEnabled ? "Sound on" : "Sound off"}
          >
            <SoundIcon muted={!soundEnabled} />
            <span>{soundEnabled ? "SOUND ON" : "SOUND OFF"}</span>
          </button>
          <div className="header-status">
            <span className={`status-dot status-${status}`} />
            {statusText}
          </div>
        </div>
      </header>

      <section className="game-section" id="game" aria-labelledby="game-title">
        <div className="intro-copy">
          <div className="intro-heading">
            <p className="eyebrow">CLEAR THE FIELD</p>
            <h1 id="game-title">Think twice.<br />Click once.</h1>
            <p className="intro-description">
              Every number is a clue. Reveal every safe tile without touching a mine.
            </p>
          </div>
          <div className="stats-panel" aria-label={`${difficulty.label} statistics`}>
            <div className="stat-item">
              <span>BEST</span>
              <strong>{activeStats.bestTime === null ? "—" : `${activeStats.bestTime}s`}</strong>
            </div>
            <div className="stat-item">
              <span>WINS</span>
              <strong>{activeStats.wins}</strong>
            </div>
            <div className="stat-item">
              <span>PLAYED</span>
              <strong>{activeStats.played}</strong>
            </div>
          </div>
        </div>

        <div className="difficulty-switcher" aria-label="Select difficulty">
          {DIFFICULTY_ORDER.map((key) => {
            const option = key === "custom" ? customDifficulty : DIFFICULTIES[key];
            return (
              <button
                className={key === difficultyKey ? "difficulty active" : "difficulty"}
                key={key}
                onClick={() => selectDifficulty(key)}
                type="button"
              >
                <span>{option.label}</span>
                <small>
                  {key === "custom"
                    ? `${option.shortLabel} · Edit`
                    : `${option.shortLabel} · ${option.mines} mines`}
                </small>
              </button>
            );
          })}
        </div>

        <div
          className={`game-console game-${status}`}
          style={
            {
              "--columns": difficulty.cols,
              "--rows": difficulty.rows,
            } as React.CSSProperties
          }
        >
          <div className="console-topbar">
            <div className="counter-block" aria-label={`${minesLeft} mines remaining`}>
              <span className="counter-icon"><FlagIcon /></span>
              <span className="digital-counter">{formatCounter(minesLeft)}</span>
              <small>MINES</small>
            </div>

            <button
              className="reset-button"
              type="button"
              onClick={() => {
                resetGame();
                playSound("reveal");
              }}
              aria-label="Start a new game"
              title="New game"
            >
              <span className="reset-face" aria-hidden="true">
                <span className="face-eyes" />
                <span className={status === "lost" ? "face-mouth sad" : "face-mouth"} />
              </span>
            </button>

            <div className="counter-block counter-time" aria-label={`${elapsedSeconds} seconds elapsed`}>
              <span className="counter-icon timer-icon" aria-hidden="true" />
              <span className="digital-counter">{formatCounter(elapsedSeconds)}</span>
              <small>TIME</small>
            </div>
          </div>

          <div className="board-frame" ref={boardFrameRef}>
            <div
              className="minefield"
              style={
                boardSize.width > 0
                  ? { width: boardSize.width, height: boardSize.height }
                  : undefined
              }
              role="grid"
              aria-label={`${difficulty.label} Minesweeper board`}
              aria-rowcount={difficulty.rows}
              aria-colcount={difficulty.cols}
            >
              {board.flat().map((cell) => {
                const cellIndex = cell.row * difficulty.cols + cell.col;
                const label = cell.isFlagged
                  ? `Row ${cell.row + 1}, column ${cell.col + 1}, flagged`
                  : cell.isRevealed && cell.isMine
                    ? `Row ${cell.row + 1}, column ${cell.col + 1}, mine`
                    : cell.isRevealed
                      ? `Row ${cell.row + 1}, column ${cell.col + 1}, ${cell.adjacentMines} nearby mines`
                      : `Row ${cell.row + 1}, column ${cell.col + 1}, hidden`;

                return (
                  <button
                    aria-label={label}
                    className={[
                      "cell",
                      cell.isRevealed ? "revealed" : "covered",
                      cell.isFlagged ? "flagged" : "",
                      cell.exploded ? "exploded" : "",
                      cell.isRevealed && cell.adjacentMines
                        ? NUMBER_CLASSES[cell.adjacentMines]
                        : "",
                    ].filter(Boolean).join(" ")}
                    key={`${cell.row}-${cell.col}`}
                    onClick={() => handleCellAction(cell.row, cell.col)}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      toggleFlag(cell.row, cell.col);
                    }}
                    onKeyDown={(event) => handleKeyDown(event, cell.row, cell.col)}
                    onPointerDown={(event) => {
                      if (event.pointerType === "touch") startLongPress(cell.row, cell.col);
                    }}
                    onPointerUp={cancelLongPress}
                    onPointerCancel={cancelLongPress}
                    onPointerLeave={cancelLongPress}
                    ref={(element) => {
                      cellRefs.current[cellIndex] = element;
                    }}
                    role="gridcell"
                    tabIndex={focusedCell.row === cell.row && focusedCell.col === cell.col ? 0 : -1}
                    type="button"
                  >
                    {cell.isRevealed && cell.isMine ? (
                      <MineIcon />
                    ) : cell.isFlagged ? (
                      <FlagIcon />
                    ) : cell.isRevealed && cell.adjacentMines > 0 ? (
                      cell.adjacentMines
                    ) : null}
                  </button>
                );
              })}
            </div>

            {status === "won" && (
              <div className="result-panel" role="status" aria-live="polite">
                <span className="result-kicker">FIELD CLEARED</span>
                <strong>Sharp work.</strong>
                <span>{elapsedSeconds}s · {difficulty.label}</span>
                <button type="button" onClick={() => resetGame()}>
                  Play again
                </button>
              </div>
            )}
          </div>

          <div className="console-footer">
            {status === "lost" ? (
              <div className="loss-summary" role="status" aria-live="polite">
                <span><MineIcon small /> ALL MINES REVEALED · {elapsedSeconds}s</span>
                <button type="button" onClick={() => resetGame()}>Play again</button>
              </div>
            ) : (
              <>
                <button
                  className={flagMode ? "flag-mode active" : "flag-mode"}
                  type="button"
                  aria-pressed={flagMode}
                  onClick={() => setFlagMode((current) => !current)}
                >
                  <FlagIcon />
                  Flag mode <span>{flagMode ? "ON" : "OFF"}</span>
                </button>
                <p><span className="desktop-hint">Right-click</span><span className="touch-hint">Hold</span> a tile to mark a mine</p>
              </>
            )}
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <span>MINESWEEPER // WEB EDITION</span>
        <span>BUILT FOR FOCUS</span>
      </footer>

      {customPanelOpen && (
        <div
          className="custom-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCustomPanelOpen(false);
          }}
        >
          <section
            className="custom-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-title"
          >
            <div className="custom-panel-header">
              <div>
                <span>CUSTOM FIELD</span>
                <h2 id="custom-title">Build your board.</h2>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setCustomPanelOpen(false)}
                aria-label="Close custom settings"
              >
                ×
              </button>
            </div>

            <div className="custom-controls">
              <label>
                <span><b>WIDTH</b><strong>{customDraft.cols}</strong></span>
                <input
                  type="range"
                  min="8"
                  max="30"
                  value={customDraft.cols}
                  onChange={(event) =>
                    updateCustomDraft("cols", Number(event.target.value))
                  }
                />
              </label>
              <label>
                <span><b>HEIGHT</b><strong>{customDraft.rows}</strong></span>
                <input
                  type="range"
                  min="8"
                  max="20"
                  value={customDraft.rows}
                  onChange={(event) =>
                    updateCustomDraft("rows", Number(event.target.value))
                  }
                />
              </label>
              <label>
                <span><b>MINES</b><strong>{customDraft.mines}</strong></span>
                <input
                  type="range"
                  min="1"
                  max={Math.max(1, customDraft.rows * customDraft.cols - 9)}
                  value={customDraft.mines}
                  onChange={(event) =>
                    updateCustomDraft("mines", Number(event.target.value))
                  }
                />
              </label>
            </div>

            <div className="custom-summary">
              <span>{customDraft.cols} × {customDraft.rows} FIELD</span>
              <strong>{customDraft.rows * customDraft.cols - customDraft.mines} SAFE TILES</strong>
            </div>

            <div className="custom-actions">
              <button type="button" onClick={() => setCustomPanelOpen(false)}>
                Cancel
              </button>
              <button type="button" onClick={applyCustomDifficulty}>
                Start custom game
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
