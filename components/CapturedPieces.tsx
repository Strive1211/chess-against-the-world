
import type { Move } from "chess.js";

type CapturedPiecesProps = {
  history: Move[];
  color: "w" | "b";
};

const pieceSymbols = {
  w: {
    p: "♙",
    n: "♘",
    b: "♗",
    r: "♖",
    q: "♕",
    k: "♔",
  },
  b: {
    p: "♟",
    n: "♞",
    b: "♝",
    r: "♜",
    q: "♛",
    k: "♚",
  },
};

const pieceValues = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export default function CapturedPieces({
  history,
  color,
}: CapturedPiecesProps) {
  const opponentColor = color === "w" ? "b" : "w";

  const captured = history
    .filter((move) => move.color === color)
    .flatMap((move) =>
      move.captured ? [move.captured] : []
    )
    .sort((a, b) => pieceValues[a] - pieceValues[b]);

  const capturedValue = captured.reduce(
    (total, piece) => total + pieceValues[piece],
    0
  );

  const lostValue = history
    .filter((move) => move.color === opponentColor)
    .reduce(
      (total, move) =>
        total + (move.captured
          ? pieceValues[move.captured]
          : 0),
      0
    );

  const advantage = capturedValue - lostValue;

  return (
    <div className="flex min-h-[36px] items-center
                    gap-2 rounded-lg bg-neutral-900
                    px-3 py-1 text-white">

      <div className="flex flex-wrap items-center">
        {captured.length === 0 ? (
          <span className="text-xs text-neutral-500">
            No captures yet
          </span>
        ) : (
          captured.map((piece, index) => (
            <span
              key={`${piece}-${index}`}
              className="text-2xl leading-none"
            >
              {pieceSymbols[opponentColor][piece]}
            </span>
          ))
        )}
      </div>

      {advantage > 0 && (
        <span className="text-sm font-medium
                         text-neutral-400">
          +{advantage}
        </span>
      )}
    </div>
  );
}
