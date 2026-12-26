"use client";

import { useEffect, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { reconstructGame } from "@/lib/game";
import { createGame, getGame, getActiveGame, submitPlayerMove, requestWorldMove, terminateGame, type GameState, type PlayerMoveResponse } from "@/lib/game-api";
import MoveHistory from "@/components/MoveHistory";
import CapturedPieces from "@/components/CapturedPieces";

type PromotionPiece = "q" | "r" | "b" | "n";
type PendingPromotion = { from: Square; to: Square };
const promotionOptions: { piece: PromotionPiece; symbol: string; label: string }[] = [
  { piece: "q", symbol: "\u2655", label: "Queen" },
  { piece: "r", symbol: "\u2656", label: "Rook" },
  { piece: "b", symbol: "\u2657", label: "Bishop" },
  { piece: "n", symbol: "\u2658", label: "Knight" },
];

type BoardState = PlayerMoveResponse & Pick<GameState, "engineUsed" | "engineRating">;

export default function ChessGame() {
  const game = useRef(new Chess());
  const current = useRef<BoardState | null>(null);
  const [state, setState] = useState<BoardState | null>(null);
  const [position, setPosition] = useState(game.current.fen());
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const initialLoadStarted = useRef(false);
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState("");
  const [needsSync, setNeedsSync] = useState(false);
  const [showSurrenderConfirmation, setShowSurrenderConfirmation] = useState(false);
  const [takeoverRating, setTakeoverRating] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const requestInProgress = useRef(false);
  const history = game.current.history({ verbose: true });
  const isSurrendered = state?.termination === "SURRENDER";
  const isGameFinished = !!state && state.result !== "IN_PROGRESS";
  const isPopupOpen = pendingPromotion !== null || takeoverRating !== null || showSurrenderConfirmation;

  function applyState(next: BoardState) {
    const reconstructed = reconstructGame(next.moves);
    if (reconstructed.fen() !== next.fen) throw new Error("Server position mismatch.");
    if (current.current?.id === next.id && !current.current.engineUsed && next.engineUsed) {
      setTakeoverRating(next.engineRating);
    }
    game.current = reconstructed;
    current.current = next;
    setState(next);
    setPosition(next.fen);
    setNeedsSync(false);
  }

  async function run(action: () => Promise<void>) {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setIsThinking(true);
    setError("");
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Request failed.");
      if (current.current) {
        setNeedsSync(true);
        try { applyState(await getGame(current.current.id)); }
        catch { /* Keep board locked until synchronization succeeds. */ }
      }
    } finally {
      requestInProgress.current = false;
      setIsThinking(false);
    }
  }

async function makeWorldMove() {
  const saved = current.current;

  if (
    !saved ||
    saved.result !== "IN_PROGRESS" ||
    saved.turn !== "b"
  ) return;

  const thinkingTime =
    2000 + Math.floor(Math.random() * 3001);

  const [next] = await Promise.all([
    requestWorldMove(saved.id, saved.moves.length),
    new Promise<void>((resolve) =>
      setTimeout(resolve, thinkingTime)
    ),
  ]);

  applyState(next);
}

  async function resumeGame() {
    setIsLoading(true);
    setLoadFailed(false);
    await run(async () => {
      let saved: GameState | null;
      try {
        saved = await getActiveGame();
        if (saved) applyState(saved);
      } catch (err) {
        setLoadFailed(true);
        throw err;
      }
      if (saved) await makeWorldMove();
    });
    setIsLoading(false);
  }

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    void resumeGame();
    // Initial load only; the ref also guards development Strict Mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function makePlayerMove(from: Square, to: Square, promotion?: PromotionPiece): boolean {
    const saved = current.current;
    if (!saved || isLoading || loadFailed || needsSync || requestInProgress.current || saved.result !== "IN_PROGRESS" || saved.turn !== "w" || takeoverRating !== null || showSurrenderConfirmation) return false;
    setPendingPromotion(null);
    void run(async () => {
      const next = await submitPlayerMove(saved.id, from + to + (promotion ?? ""), saved.moves.length);
      applyState({ ...saved, ...next });
      await makeWorldMove();
    });
    // Snap back until the authoritative server response arrives.
    return false;
  }

  function onPieceDrop({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }): boolean {
    if (!state || isLoading || loadFailed || needsSync || !targetSquare || isPopupOpen || requestInProgress.current || isGameFinished || game.current.turn() !== "w") return false;
    const from = sourceSquare as Square;
    const to = targetSquare as Square;
    const matching = game.current.moves({ square: from, verbose: true }).filter(move => move.to === to);
    if (!matching.length) return false;
    if (matching.some(move => move.promotion)) {
      setPendingPromotion({ from, to });
      return false;
    }
    return makePlayerMove(from, to);
  }

  function handlePromotion(piece: PromotionPiece) {
    if (pendingPromotion) makePlayerMove(pendingPromotion.from, pendingPromotion.to, piece);
  }

  async function surrenderGame() {
    setShowSurrenderConfirmation(false);
    await run(async () => {
      const saved = current.current;
      if (!saved || saved.result !== "IN_PROGRESS") return;
      applyState(await terminateGame(saved.id, "SURRENDER", saved.moves.length));
    });
  }

  async function restartGame() {
    if (isLoading || loadFailed) return;
    await run(async () => {
      if (needsSync && current.current) applyState(await getGame(current.current.id));
      const saved = current.current;
      if (saved?.result === "IN_PROGRESS") {
        applyState(await terminateGame(saved.id, "ABANDON", saved.moves.length));
      }
      applyState(await createGame());
      setPendingPromotion(null);
      setTakeoverRating(null);
      setShowSurrenderConfirmation(false);
    });
  }

  async function retry() {
    if (loadFailed) { await resumeGame(); return; }
    if (!current.current) { await restartGame(); return; }
    await run(async () => {
      applyState(await getGame(current.current!.id));
      await makeWorldMove();
    });
  }

  function getGameStatus(): string {
    if (isLoading) return "Restoring saved game...";
    if (loadFailed) return "Unable to load saved game";
    if (isThinking) return current.current?.turn === "b" ? "The World is thinking..." : "Updating game...";
    if (needsSync) return "Game needs synchronization";
    if (!state) return "Select New Game to begin";
    if (isSurrendered) return "You surrendered to the World!";
    if (state.result === "WIN") return "You defeated the World!";
    if (state.result === "LOSS") return "The World defeated you!";
    if (state.result === "ABANDONED") return "Game abandoned";
    if (state.result === "DRAW") return "Draw — " + (state.termination ?? "").toLowerCase().replaceAll("_", " ");
    if (pendingPromotion) return "Choose your promotion piece";
    return state.turn === "w" ? "Your turn" : "World's turn";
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
                  !!state && !isLoading && !loadFailed && !needsSync && !isThinking &&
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
                    {takeoverRating < 1800 ? "\u{1F480}" : "\u{1F525}"}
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
                      onClick={() => void surrenderGame()}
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

          {error && (
            <div className="text-center text-red-500">
              <p>{error}</p>

              <button
                disabled={isLoading || isThinking || isPopupOpen}
                onClick={() => void retry()}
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
            onClick={() => void restartGame()}
            disabled={isLoading || loadFailed || isThinking || isPopupOpen}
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
              !state || isLoading || loadFailed || needsSync || isThinking ||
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
