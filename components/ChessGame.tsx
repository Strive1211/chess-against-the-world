
"use client";

import { useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { getMoveHistory, normalizeMove } from "@/lib/chess";
import { getEngineMove } from "@/lib/engine";
import MoveHistory from "@/components/MoveHistory";
import CapturedPieces from "@/components/CapturedPieces";

type PromotionPiece = "q" | "r" | "b" | "n";

type PendingPromotion = {
  from: Square;
  to: Square;
};

const promotionOptions: {
  piece: PromotionPiece;
  symbol: string;
  label: string;
}[] = [
  { piece: "q", symbol: "♕", label: "Queen" },
  { piece: "r", symbol: "♖", label: "Rook" },
  { piece: "b", symbol: "♗", label: "Bishop" },
  { piece: "n", symbol: "♘", label: "Knight" },
];

export default function ChessGame() {
  const game = useRef(new Chess());

  const [position, setPosition] = useState(game.current.fen());
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState("");

  const [isSurrendered, setIsSurrendered] = useState(false);

  const [
    showSurrenderConfirmation,
    setShowSurrenderConfirmation,
  ] = useState(false);

  const [takeoverRating, setTakeoverRating] =
    useState<number | null>(null);

  const [pendingPromotion, setPendingPromotion] =
    useState<PendingPromotion | null>(null);

  const requestInProgress = useRef(false);

  const historicalRatingSum = useRef(0);
  const historicalMoveCount = useRef(0);

  const engineMode = useRef(false);
  const engineRating = useRef(1500);

  const history = game.current.history({ verbose: true });

  const isGameFinished =
    isSurrendered || game.current.isGameOver();

  const isPopupOpen =
    pendingPromotion !== null ||
    takeoverRating !== null ||
    showSurrenderConfirmation;

  async function makeWorldMove() {
    if (
      requestInProgress.current ||
      isSurrendered ||
      game.current.turn() !== "b" ||
      game.current.isGameOver()
    ) {
      return;
    }

    requestInProgress.current = true;
    setIsThinking(true);
    setError("");

    try {
      let move: string;
      let historicalRating: number | null = null;

      if (engineMode.current) {
        move = await getEngineMove(
          game.current.fen(),
          engineRating.current
        );
      } else {
        const moveHistory = getMoveHistory(game.current);

        const response = await fetch(
          `/api/world-move?play=${encodeURIComponent(moveHistory)}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch World move.");
        }

        const data = await response.json();

        if (data.move === null) {
          engineRating.current =
            historicalMoveCount.current > 0
              ? Math.round(
                  historicalRatingSum.current /
                    historicalMoveCount.current
                )
              : 1500;

          engineMode.current = true;

          setTakeoverRating(engineRating.current);

          console.log(
            "Engine takeover. Target rating:",
            engineRating.current
          );

          move = await getEngineMove(
            game.current.fen(),
            engineRating.current
          );
        } else {
          if (typeof data.move !== "string") {
            throw new Error("Invalid historical move.");
          }

          move = data.move;

          if (
            typeof data.averageRating === "number" &&
            Number.isFinite(data.averageRating) &&
            data.averageRating > 0
          ) {
            historicalRating = data.averageRating;
          }
        }
      }

      move = normalizeMove(game.current, move);

      game.current.move({
        from: move.slice(0, 2),
        to: move.slice(2, 4),
        ...(move.length === 5
          ? { promotion: move[4] }
          : {}),
      });

      if (historicalRating !== null) {
        historicalRatingSum.current += historicalRating;
        historicalMoveCount.current += 1;
      }

      setPosition(game.current.fen());
    } catch (err) {
      console.error(err);
      setError("The World could not make a move. Please retry.");
    } finally {
      requestInProgress.current = false;
      setIsThinking(false);
    }
  }

  function makePlayerMove(
    from: Square,
    to: Square,
    promotion?: PromotionPiece
  ): boolean {
    if (
      requestInProgress.current ||
      isSurrendered ||
      showSurrenderConfirmation ||
      takeoverRating !== null ||
      game.current.turn() !== "w" ||
      game.current.isGameOver()
    ) {
      return false;
    }

    try {
      game.current.move({
        from,
        to,
        ...(promotion ? { promotion } : {}),
      });

      setPosition(game.current.fen());
      setPendingPromotion(null);

      if (!game.current.isGameOver()) {
        void makeWorldMove();
      }

      return true;
    } catch {
      return false;
    }
  }

  function onPieceDrop({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }): boolean {
    if (
      !targetSquare ||
      isPopupOpen ||
      isSurrendered ||
      requestInProgress.current ||
      game.current.turn() !== "w" ||
      game.current.isGameOver()
    ) {
      return false;
    }

    const from = sourceSquare as Square;
    const to = targetSquare as Square;

    const legalMoves = game.current.moves({
      square: from,
      verbose: true,
    });

    const matchingMoves = legalMoves.filter(
      (move) => move.to === to
    );

    if (matchingMoves.length === 0) {
      return false;
    }

    const requiresPromotion = matchingMoves.some(
      (move) => Boolean(move.promotion)
    );

    if (requiresPromotion) {
      setPendingPromotion({ from, to });
      return false;
    }

    return makePlayerMove(from, to);
  }

  function handlePromotion(piece: PromotionPiece) {
    if (!pendingPromotion) {
      return;
    }

    makePlayerMove(
      pendingPromotion.from,
      pendingPromotion.to,
      piece
    );
  }

  function surrenderGame() {
    if (
      requestInProgress.current ||
      isSurrendered ||
      game.current.isGameOver() ||
      game.current.history().length === 0
    ) {
      return;
    }

    setIsSurrendered(true);
    setShowSurrenderConfirmation(false);
    setPendingPromotion(null);
    setTakeoverRating(null);
    setError("");
  }

  function getGameStatus(): string {
    if (isSurrendered) {
      return "You surrendered to the World!";
    }

    if (game.current.isCheckmate()) {
      return game.current.turn() === "b"
        ? "You defeated the World!"
        : "The World defeated you!";
    }

    if (game.current.isStalemate()) {
      return "Draw by stalemate";
    }

    if (game.current.isThreefoldRepetition()) {
      return "Draw by threefold repetition";
    }

    if (game.current.isInsufficientMaterial()) {
      return "Draw by insufficient material";
    }

    if (game.current.isDraw()) {
      return "Game drawn";
    }

    if (pendingPromotion) {
      return "Choose your promotion piece";
    }

    if (isThinking) {
      return "The World is thinking...";
    }

    return game.current.turn() === "w"
      ? "Your turn"
      : "World's turn";
  }

  function restartGame() {
    if (requestInProgress.current) {
      return;
    }

    game.current.reset();

    historicalRatingSum.current = 0;
    historicalMoveCount.current = 0;

    engineMode.current = false;
    engineRating.current = 1500;

    setPosition(game.current.fen());
    setIsThinking(false);
    setPendingPromotion(null);
    setTakeoverRating(null);
    setIsSurrendered(false);
    setShowSurrenderConfirmation(false);
    setError("");
  }

  return (
    <div className="mx-auto w-full max-w-[850px]">
      <div className="grid grid-cols-1 items-start
                      gap-6 md:grid-cols-[minmax(0,500px)_minmax(0,1fr)]">

        {/* Main gameplay area */}

        <div className="w-full min-w-0 space-y-3">

          {/* World player information */}

          <div className="space-y-2">
            <p className="font-semibold">
              The World
            </p>

            <CapturedPieces
              history={history}
              color="b"
            />
          </div>

          {/* Game status */}

          <p
            aria-live="polite"
            className="text-center font-medium"
          >
            {getGameStatus()}
          </p>

          {/* Chessboard and overlays */}

          <div className="relative">
            <Chessboard
              options={{
                position,
                allowDragging:
                  !isThinking &&
                  !isPopupOpen &&
                  !isGameFinished &&
                  game.current.turn() === "w",
                onPieceDrop,
              }}
            />

            {/* Engine takeover popup */}

            {takeoverRating !== null && (
              <div
                className="absolute inset-0 z-20 flex
                           items-center justify-center
                           bg-black/70 backdrop-blur-sm"
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="World announcement"
                  className="w-[90%] rounded-xl border
                             border-neutral-700 bg-neutral-900
                             p-6 text-center text-white shadow-xl"
                >
                  <div className="mb-4 text-5xl">
                    {takeoverRating < 1800 ? "💀" : "🔥"}
                  </div>

                  <h2 className="mb-3 text-xl font-bold">
                    {takeoverRating < 1800
                      ? "The World is speechless."
                      : "The World is impressed."}
                  </h2>

                  <p className="leading-relaxed text-gray-300">
                    {takeoverRating < 1800
                      ? "The World has never seen a position this bad. Switching to a weak engine."
                      : "You're too strong for the World. Engaging assistance. Good luck!"}
                  </p>

                  <button
                    onClick={() => setTakeoverRating(null)}
                    className="mt-6 w-full rounded-lg
                               bg-neutral-700 px-4 py-3
                               font-medium hover:bg-neutral-600"
                  >
                    Continue playing
                  </button>
                </div>
              </div>
            )}

            {/* Pawn promotion popup */}

            {pendingPromotion && (
              <div
                className="absolute inset-0 z-10 flex
                           items-center justify-center
                           bg-black/60"
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Pawn promotion"
                  className="w-[90%] rounded-xl bg-neutral-900
                             p-4 text-center text-white shadow-xl"
                >
                  <h2 className="mb-4 text-lg font-semibold">
                    Promote your pawn
                  </h2>

                  <div className="grid grid-cols-4 gap-2">
                    {promotionOptions.map((option) => (
                      <button
                        key={option.piece}
                        onClick={() =>
                          handlePromotion(option.piece)
                        }
                        className="flex flex-col items-center
                                   rounded-lg bg-neutral-800
                                   p-2 hover:bg-neutral-700"
                      >
                        <span className="text-4xl">
                          {option.symbol}
                        </span>

                        <span className="mt-2 text-xs">
                          {option.label}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setPendingPromotion(null)}
                    className="mt-4 text-sm text-gray-400
                               hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Surrender confirmation popup */}

            {showSurrenderConfirmation && (
              <div
                className="absolute inset-0 z-30 flex
                           items-center justify-center
                           bg-black/70 backdrop-blur-sm"
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Confirm surrender"
                  className="w-[90%] rounded-xl border
                             border-neutral-700 bg-neutral-900
                             p-6 text-center text-white shadow-xl"
                >
                  <div className="mb-4 text-5xl">
                    🏳️
                  </div>

                  <h2 className="mb-3 text-xl font-bold">
                    Surrender to the World?
                  </h2>

                  <p className="text-gray-300">
                    The World will claim victory.
                    Are you sure you want to surrender?
                  </p>

                  <div className="mt-6 space-y-3">
                    <button
                      onClick={surrenderGame}
                      className="w-full rounded-lg
                                 bg-red-700 px-4 py-3
                                 font-medium hover:bg-red-600"
                    >
                      Confirm surrender
                    </button>

                    <button
                      onClick={() =>
                        setShowSurrenderConfirmation(false)
                      }
                      className="w-full rounded-lg
                                 bg-neutral-700 px-4 py-3
                                 font-medium hover:bg-neutral-600"
                    >
                      Keep fighting
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Human player information */}

          <div className="space-y-2">
            <p className="font-semibold">
              You
            </p>

            <CapturedPieces
              history={history}
              color="w"
            />
          </div>

          {/* Surrender result */}

          {isSurrendered && (
            <div
              className="rounded-lg border border-neutral-700
                         bg-neutral-900 p-4 text-center text-white"
            >
              <div className="mb-2 text-3xl">🌍</div>

              <p className="font-semibold">
                The World claims another victory.
              </p>

              <p className="mt-1 text-sm text-neutral-400">
                Better luck next time!
              </p>
            </div>
          )}

          {/* Error handling */}

          {error && !isGameFinished && (
            <div className="text-center text-red-500">
              <p>{error}</p>

              <button
                disabled={isThinking || isPopupOpen}
                onClick={() => void makeWorldMove()}
                className="mt-2 rounded border px-4 py-2"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Sidebar */}

        <div className="w-full min-w-0 space-y-4">
          <MoveHistory history={history} />

          <button
            onClick={restartGame}
            disabled={isThinking || isPopupOpen}
            className="w-full rounded-lg bg-neutral-800
                       px-4 py-3 font-medium text-white
                       hover:bg-neutral-700
                       disabled:opacity-50"
          >
            New Game
          </button>

          <button
            onClick={() =>
              setShowSurrenderConfirmation(true)
            }
            disabled={
              isThinking ||
              isGameFinished ||
              isPopupOpen ||
              history.length === 0
            }
            className="w-full rounded-lg border
                       border-red-700 px-4 py-3
                       font-medium text-red-500
                       hover:bg-red-950 hover:text-red-400
                       disabled:cursor-not-allowed
                       disabled:opacity-40"
          >
             Surrender
          </button>
        </div>
      </div>
    </div>
  );
}
