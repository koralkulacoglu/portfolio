"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chess, type Square } from "chess.js";
import {
  Chessboard,
  defaultPieces,
  type PieceRenderObject,
} from "react-chessboard";

type PuzzleData = {
  id: string;
  fenBefore: string;
  lastMove: string;
  solution: string[];
  color: "white" | "black";
  mateIn: number | null;
  anyMate: boolean;
  found: boolean;
  played: string;
  date: string;
  speed: string;
  tc: string;
  me: number;
  opp: number;
  result: "win" | "loss" | "draw";
  end: string;
  clock: number | null;
};

type Status = "loading" | "watch" | "play" | "wrong" | "solved" | "revealed";

const STORE = "solved-puzzles";
const FADE_MS = 150;
const CURRENT = "current-puzzle";

const pieces: PieceRenderObject = Object.fromEntries(
  Object.entries(defaultPieces).map(([key, render]) => [
    key,
    (props?: Parameters<PieceRenderObject[string]>[0]) =>
      render({ ...props, fill: key[0] === "w" ? "var(--pc-white)" : "var(--pc-black)" }),
  ]),
);

const tint = (pct: number) => `color-mix(in oklab, var(--accent) ${pct}%, transparent)`;

function readSolved(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]");
  } catch {
    return [];
  }
}

function parseUci(uci: string) {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: uci[4],
  };
}

/** A stable pick, per puzzle, of whether to give a clue: roughly half of them get one. */
function clue(p: PuzzleData) {
  let h = 0;
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  if (h % 2) return null;
  return p.mateIn ? `mate in ${p.mateIn}` : "find the winning line";
}

/** What happened at this point in the real game, kept to one short line. */
function inGame(p: PuzzleData) {
  if (p.found) return "I found this in the game";
  const tail =
    p.result === "win"
      ? "won anyway"
      : p.result === "draw"
        ? "drew"
        : p.end === "outoftime"
          ? "lost on time"
          : "lost";
  return `I played ${p.played} and ${tail}`;
}

export function Puzzle() {
  const [puzzles, setPuzzles] = useState<PuzzleData[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [fen, setFen] = useState("8/8/8/8/8/8/8/8 w - - 0 1");
  const [status, setStatus] = useState<Status>("loading");
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [selected, setSelected] = useState<Square | null>(null);
  const [hint, setHint] = useState(false);
  const [wrongSq, setWrongSq] = useState<string | null>(null);
  const [plies, setPlies] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [fading, setFading] = useState(true);
  const [orientation, setOrientation] = useState<"white" | "black">("white");

  const game = useRef(new Chess());
  const step = useRef(0);
  const timers = useRef<number[]>([]);

  const p = puzzles?.[idx];

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const play = useCallback((uci: string) => {
    const g = game.current;
    const m = g.move(parseUci(uci));
    setFen(g.fen());
    setLastMove([m.from, m.to]);
    setPlies((n) => n + 1);
    return m;
  }, []);

  const load = useCallback((pz: PuzzleData) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setSelected(null);
    setHint(false);
    setWrongSq(null);
    setPlies(0);
    setStatus("watch");
    // Fade the old board out, swap position and side while it's hidden, then fade back in.
    setFading(true);
    later(() => {
      game.current = new Chess(pz.fenBefore);
      step.current = 0;
      setAnimate(false);
      setFen(pz.fenBefore);
      setOrientation(pz.color);
      setLastMove(null);
      setFading(false);
      later(() => setAnimate(true), 100);
      later(() => {
        const g = game.current;
        const m = g.move(parseUci(pz.lastMove));
        setFen(g.fen());
        setLastMove([m.from, m.to]);
        setStatus("play");
      }, 600);
    }, FADE_MS);
  }, []);

  useEffect(() => {
    fetch("/puzzles.json")
      .then((r) => r.json())
      .then((data: PuzzleData[]) => {
        const done = readSolved();
        setPuzzles(data);
        let current = -1;
        try {
          const id = localStorage.getItem(CURRENT);
          current = data.findIndex((d) => d.id === id);
        } catch {}
        if (current === -1) current = data.findIndex((d) => !done.includes(d.id));
        setIdx(current === -1 ? 0 : current);
      })
      .catch(() => setStatus("loading"));
    return () => timers.current.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (!p) return;
    load(p);
    try {
      localStorage.setItem(CURRENT, p.id);
    } catch {}
  }, [p, load]);

  const markSolved = (id: string) => {
    const s = readSolved();
    if (s.includes(id)) return;
    try {
      localStorage.setItem(STORE, JSON.stringify([...s, id]));
    } catch {}
  };

  const tryMove = (from: Square, to: Square): boolean => {
    if (!p || status !== "play") return false;
    const g = game.current;
    const expected = p.solution[step.current];
    const exp = parseUci(expected);
    const promotion = exp.from === from && exp.to === to && exp.promotion ? exp.promotion : "q";

    let m;
    try {
      m = g.move({ from, to, promotion });
    } catch {
      return false;
    }
    setSelected(null);
    setHint(false);

    const uci = m.from + m.to + (m.promotion ?? "");
    const mate = g.isCheckmate();

    if (uci !== expected && !mate) {
      setFen(g.fen());
      setWrongSq(to);
      setStatus("wrong");
      later(() => {
        g.undo();
        setFen(g.fen());
        setWrongSq(null);
        setStatus("play");
      }, 700);
      return true;
    }

    g.undo();
    play(uci);
    step.current += 1;

    if (mate || step.current >= p.solution.length) {
      setStatus("solved");
      markSolved(p.id);
      // Give the game note time to be read, then move on. Loading any puzzle clears this timer.
      later(() => go(1), 3000);
      return true;
    }

    setStatus("watch");
    later(() => {
      play(p.solution[step.current]);
      step.current += 1;
      setStatus("play");
    }, 450);
    return true;
  };

  const reveal = () => {
    if (!p || status !== "play") return;
    setStatus("revealed");
    setSelected(null);
    setHint(false);
    const rest = p.solution.slice(step.current);
    rest.forEach((uci, i) =>
      later(() => {
        play(uci);
        step.current += 1;
      }, 350 + i * 700),
    );
  };

  const go = (d: number) => {
    if (!puzzles) return;
    setIdx((i) => (i + d + puzzles.length) % puzzles.length);
  };

  const mine = p?.color === "white" ? "w" : "b";

  const targets = useMemo(() => {
    if (!selected) return [] as { to: string; capture: boolean }[];
    return game.current
      .moves({ square: selected, verbose: true })
      .map((m) => ({ to: m.to, capture: m.isCapture() || m.isEnPassant() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, fen]);

  const squareStyles = useMemo(() => {
    const s: Record<string, React.CSSProperties> = {};
    if (lastMove) {
      s[lastMove[0]] = { backgroundColor: tint(22) };
      s[lastMove[1]] = { backgroundColor: tint(30) };
    }
    if (selected) s[selected] = { backgroundColor: tint(40) };
    for (const t of targets) {
      s[t.to] = {
        ...s[t.to],
        backgroundImage: t.capture
          ? `radial-gradient(circle, transparent 62%, ${tint(55)} 64%)`
          : `radial-gradient(circle, ${tint(55)} 17%, transparent 19%)`,
      };
    }
    if (hint && p) {
      const from = p.solution[step.current]?.slice(0, 2);
      if (from) s[from] = { ...s[from], boxShadow: `inset 0 0 0 3px var(--accent)` };
    }
    if (wrongSq) s[wrongSq] = { backgroundColor: "color-mix(in oklab, #c0392b 45%, transparent)" };
    return s;
  }, [lastMove, selected, targets, hint, wrongSq, p]);

  const onSquareClick = ({ square, piece }: { square: string; piece: { pieceType: string } | null }) => {
    if (status !== "play") return;
    if (selected && targets.some((t) => t.to === square)) {
      tryMove(selected, square as Square);
      return;
    }
    if (piece && piece.pieceType[0] === mine && square !== selected) setSelected(square as Square);
    else setSelected(null);
  };

  let message: React.ReactNode = "Loading…";
  if (p) {
    if (status === "solved" || status === "revealed") message = inGame(p);
    else if (status === "wrong") message = "Not that one";
    else if (plies > 0) message = "Good, keep going";
    else if (idx === 0)
      message = (
        <>
          Try this puzzle{" "}
          <Link href="/projects/chess-puzzle-maker" className="link">
            generated
          </Link>{" "}
          from my games
        </>
      );
    else {
      const side = p.color === "white" ? "White" : "Black";
      message = clue(p) ? `${side} to play, ${clue(p)}` : `${side} to play`;
    }
  }

  const done = status === "solved" || status === "revealed";

  return (
    <div>
      <div
        className={`aspect-square w-full transition-opacity duration-150 motion-reduce:transition-none ${fading ? "opacity-0" : ""} ${status === "wrong" ? "nudge" : ""}`}
      >
        <Chessboard
          options={{
            id: "puzzle",
            position: fen,
            boardOrientation: orientation,
            pieces,
            animationDurationInMs: 220,
            showAnimations: animate,
            allowDrawingArrows: true,
            arrowOptions: {
              colors: {
                default: "var(--accent)",
                shift: "var(--accent)",
                ctrl: "var(--accent)",
                alt: "var(--accent)",
                meta: "var(--accent)",
              },
              color: "var(--accent)",
              secondaryColor: "var(--accent)",
              tertiaryColor: "var(--accent)",
              arrowLengthReducerDenominator: 8,
              sameTargetArrowLengthReducerDenominator: 4,
              arrowWidthDenominator: 6,
              activeArrowWidthMultiplier: 0.9,
              opacity: 0.7,
              activeOpacity: 0.5,
              arrowStartOffset: 0,
            },
            lightSquareStyle: { backgroundColor: "var(--sq-light)" },
            darkSquareStyle: { backgroundColor: "var(--sq-dark)" },
            showNotation: false,
            dropSquareStyle: { boxShadow: "inset 0 0 0 2px var(--accent)" },
            draggingPieceGhostStyle: { opacity: 0.35 },
            squareStyles,
            canDragPiece: ({ piece }) => status === "play" && piece.pieceType[0] === mine,
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
              targetSquare ? tryMove(sourceSquare as Square, targetSquare as Square) : false,
            onSquareClick,
          }}
        />
      </div>

      {/* Actions on the left, puzzle counter pinned to the right so it never moves. */}
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[1.1rem] leading-normal text-muted">
        <div className="flex gap-x-4">
          {done ? (
            <>
              <button className="link" onClick={() => go(1)}>
                next
              </button>
              <button className="link" onClick={() => p && load(p)}>
                retry
              </button>
            </>
          ) : (
            <>
              <button className="link disabled:opacity-50" onClick={() => setHint(true)} disabled={status !== "play"}>
                hint
              </button>
              <button className="link disabled:opacity-50" onClick={reveal} disabled={status !== "play"}>
                show line
              </button>
            </>
          )}
        </div>
        {puzzles && (
          <div className="ml-auto flex items-baseline gap-x-1 tabular-nums">
            <button onClick={() => go(-1)} className="px-1 transition-colors hover:text-accent" aria-label="Previous puzzle">
              ←
            </button>
            <span className="inline-block min-w-[4.6em] text-center text-faint">
              {idx + 1} of {puzzles.length}
            </span>
            <button onClick={() => go(1)} className="px-1 transition-colors hover:text-accent" aria-label="Next puzzle">
              →
            </button>
          </div>
        )}
      </div>

      <p className="mt-3 min-h-[1.5em] text-[1.1rem] leading-normal" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
