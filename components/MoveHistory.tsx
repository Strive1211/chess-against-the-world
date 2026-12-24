
"use client";

import { useEffect, useRef } from "react";
import type { Move } from "chess.js";

type MoveHistoryProps = {
  history: Move[];
};

export default function MoveHistory({
  history,
}: MoveHistoryProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const rows = Array.from(
    { length: Math.ceil(history.length / 2) },
    (_, index) => ({
      number: index + 1,
      white: history[index * 2]?.san ?? "",
      black: history[index * 2 + 1]?.san ?? "",
    })
  );

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop =
        scrollRef.current.scrollHeight;
    }
  }, [history.length]);

  return (
    <div className="w-full overflow-hidden rounded-xl
                    border border-neutral-700
                    bg-neutral-900 text-white">

      <h2 className="border-b border-neutral-700
                     px-4 py-3 font-semibold">
        Move History
      </h2>

      <div className="grid grid-cols-[48px_1fr_1fr]
                      bg-neutral-800 px-3 py-2
                      text-sm text-neutral-400">
        <span>#</span>
        <span>White</span>
        <span>Black</span>
      </div>

      <div
        ref={scrollRef}
        className="h-[300px] overflow-y-auto"
      >
        {rows.length === 0 ? (
          <p className="p-4 text-center text-sm
                        text-neutral-500">
            No moves played yet.
          </p>
        ) : (
          rows.map((row) => (
            <div
              key={row.number}
              className="grid grid-cols-[48px_1fr_1fr]
                         px-3 py-2 text-sm
                         odd:bg-neutral-800/50"
            >
              <span className="text-neutral-500">
                {row.number}.
              </span>

              <span>{row.white}</span>
              <span>{row.black}</span>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-neutral-700
                      px-4 py-3 text-xs
                      text-neutral-400">
        {history.length} half-moves played
      </div>
    </div>
  );
}
