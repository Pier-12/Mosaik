"use client";

import { useEffect, useRef, useState } from "react";
import {
  IDLE_COLOR,
  pickActiveCue,
  renderCue,
  rgbToCss,
  type Cue,
  type SeatPosition,
} from "@mosaik/shared";
import type { ServerClock } from "@/lib/server-clock";

interface PixelScreenProps {
  clock: ServerClock;
  cues: Cue[];
  seat: SeatPosition;
  rows: number;
  cols: number;
  onExit: () => void;
}

/** L'écran entier devient UN pixel : sa couleur est calculée à chaque image. */
export function PixelScreen({
  clock,
  cues,
  seat,
  rows,
  cols,
  onExit,
}: PixelScreenProps) {
  const screenRef = useRef<HTMLDivElement>(null);
  const idleTextRef = useRef<HTMLParagraphElement>(null);
  const cuesRef = useRef(cues);
  const barTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [barVisible, setBarVisible] = useState(false);

  // La boucle d'animation lit toujours la dernière liste, sans être recréée.
  useEffect(() => {
    cuesRef.current = cues;
  }, [cues]);

  useEffect(() => {
    let frame = 0;
    let lastCss = "";
    let lastIdle: boolean | null = null;

    function render(frameTime: number) {
      // frameTime est l'horodatage de l'image, sur la même échelle que performance.now().
      const t = clock.fromPerfTime(frameTime);
      const cue = clock.isSynced ? pickActiveCue(cuesRef.current, t) : null;
      const rgb = cue
        ? renderCue(cue, {
            row: seat.row,
            col: seat.col,
            rows,
            cols,
            t: t - cue.startAt,
          })
        : IDLE_COLOR;

      // On n'écrit dans le DOM que si quelque chose change.
      const css = rgbToCss(rgb);
      if (css !== lastCss && screenRef.current) {
        screenRef.current.style.backgroundColor = css;
        lastCss = css;
      }

      // « En attente » : aucune consigne, ou un arrêt (le noir est une consigne).
      const idle = cue === null || cue.type === "BLACKOUT";
      if (idle !== lastIdle && idleTextRef.current) {
        idleTextRef.current.style.opacity = idle ? "1" : "0";
        lastIdle = idle;
      }
      frame = requestAnimationFrame(render);
    }

    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [clock, seat.row, seat.col, rows, cols]);

  useEffect(() => () => clearTimeout(barTimer.current), []);

  function revealBar() {
    setBarVisible(true);
    clearTimeout(barTimer.current);
    barTimer.current = setTimeout(() => setBarVisible(false), 3000);
  }

  return (
    <div
      ref={screenRef}
      onClick={revealBar}
      style={{ backgroundColor: "#000000" }}
      className="fixed inset-0 z-50 select-none"
    >
      <p
        ref={idleTextRef}
        className="pointer-events-none absolute inset-x-0 bottom-10 text-center text-sm text-slate-500"
      >
        En attente du spectacle…
        <br />
        Rang {seat.row + 1} · Siège {seat.col + 1}
      </p>

      {barVisible && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-black/70 px-4 py-3 text-sm text-white">
          <span>
            Rang {seat.row + 1} · Siège {seat.col + 1}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExit();
            }}
            className="rounded-lg border border-white/40 px-3 py-1.5 font-medium"
          >
            Quitter
          </button>
        </div>
      )}
    </div>
  );
}
