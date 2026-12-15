"use client";

import { Fragment } from "react";
import { seatKey, type SeatPosition } from "@mosaik/shared";

interface SeatPickerProps {
  rows: number;
  cols: number;
  taken: SeatPosition[];
  mine: SeatPosition | null;
  selected: SeatPosition | null;
  disabled?: boolean;
  onSelect: (position: SeatPosition) => void;
}

export function SeatPicker({
  rows,
  cols,
  taken,
  mine,
  selected,
  disabled = false,
  onSelect,
}: SeatPickerProps) {
  const takenKeys = new Set(taken.map(seatKey));
  const mineKey = mine ? seatKey(mine) : null;
  const selectedKey = selected ? seatKey(selected) : null;

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-slate-800 py-2 text-center text-xs uppercase tracking-widest text-slate-400">
        Scène / écran
      </div>

      {/* Les grandes grilles défilent horizontalement : les cases gardent une taille tactile. */}
      <div className="overflow-x-auto pb-2">
        <div
          className="mx-auto grid w-max gap-1.5"
          style={{ gridTemplateColumns: `1.5rem repeat(${cols}, 2.25rem)` }}
        >
          {Array.from({ length: rows }, (_, row) => (
            <Fragment key={row}>
              <div className="flex items-center justify-end pr-1 text-xs text-slate-500">
                {row + 1}
              </div>
              {Array.from({ length: cols }, (_, col) => {
                const key = seatKey({ row, col });
                const isMine = key === mineKey;
                const isTaken = takenKeys.has(key) && !isMine;
                const isSelected = key === selectedKey;

                let tone = "bg-slate-800 text-slate-200 hover:bg-slate-700";
                if (isTaken) tone = "bg-slate-900 text-slate-700";
                if (isMine) tone = "bg-emerald-600 text-white";
                if (isSelected)
                  tone = "bg-indigo-500 text-white ring-2 ring-indigo-300";

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={disabled || isTaken}
                    aria-pressed={isSelected}
                    aria-label={`Rang ${row + 1}, siège ${col + 1}${
                      isTaken ? ", occupé" : isMine ? ", ma place" : ""
                    }`}
                    onClick={() => onSelect({ row, col })}
                    className={`h-9 w-9 rounded-md text-xs font-medium disabled:cursor-not-allowed ${tone}`}
                  >
                    {col + 1}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <li>
          <span className="mr-1 inline-block h-3 w-3 rounded bg-slate-800 align-middle" />
          Libre
        </li>
        <li>
          <span className="mr-1 inline-block h-3 w-3 rounded bg-slate-900 align-middle ring-1 ring-slate-700" />
          Occupée
        </li>
        <li>
          <span className="mr-1 inline-block h-3 w-3 rounded bg-emerald-600 align-middle" />
          Ma place
        </li>
      </ul>
    </div>
  );
}
