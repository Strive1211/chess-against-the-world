"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { reconstructGame } from "@/lib/game";
import { createGame, getGame, getActiveGame, submitPlayerMove, requestWorldMove, terminateGame, type GameState, type PlayerMoveResponse } from "@/lib/game-api";
import MoveHistory from "@/components/MoveHistory";
import CapturedPieces from "@/components/CapturedPieces";
import { playChessSound, setChessSoundEnabled } from "@/lib/chess-sound";

type PromotionPiece = "q" | "r" | "b" | "n";
type PendingPromotion = { from: Square; to: Square };
const promotionOptions: { piece: PromotionPiece; symbol: string; label: string }[] = [
  { piece: "q", symbol: "\u2655", label: "Queen" },
  { piece: "r", symbol: "\u2656", label: "Rook" },
  { piece: "b", symbol: "\u2657", label: "Bishop" },
  { piece: "n", symbol: "\u2658", label: "Knight" },
];

type BoardState = PlayerMoveResponse & Pick<GameState, "engineUsed" | "engineRating">;
function getThinkingTime(): number {
  return 2000 + Math.floor(Math.random() * 3001);
}
export default function ChessGame() {
  const game = useRef(new Chess());
  const current = useRef<BoardState | null>(null);
  const [state, setState] = useState<BoardState | null>(null);
  const [position, setPosition] = useState(() => new Chess().fen());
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
  const [history, setHistory] = useState<Move[]>([]);
  const [checkedKing, setCheckedKing] = useState<Square | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalSquareStyles, setLegalSquareStyles] = useState<Record<string, CSSProperties>>({});
  const isSurrendered = state?.termination === "SURRENDER";
  const isGameFinished = !!state && state.result !== "IN_PROGRESS";
  const isPopupOpen = pendingPromotion !== null || takeoverRating !== null || showSurrenderConfirmation;

  const canPlay = !!state && !isLoading && !loadFailed && !needsSync &&
    !isThinking && !isPopupOpen && !isGameFinished && state?.turn === "w";

  function clearSelection() {
    setSelectedSquare(null);
    setLegalSquareStyles({});
  }

  function selectSquare(square: Square) {
    if (!canPlay || requestInProgress.current || game.current.get(square)?.color !== "w") {
      clearSelection();
      return;
    }
    const styles: Record<string, CSSProperties> = {
      [square]: { boxShadow: "inset 0 0 0 4px #258ade" },
    };
    for (const move of game.current.moves({ square, verbose: true })) {
      styles[move.to] = move.captured
        ? { boxShadow: "inset 0 0 0 5px rgba(13, 42, 70, .8)" }
        : { backgroundImage: "radial-gradient(circle, rgba(13, 42, 70, .65) 0 19%, transparent 20%)" };
    }
    setSelectedSquare(square);
    setLegalSquareStyles(styles);
  }

  function onSquareClick({ square }: { square: string }) {
    if (!canPlay || requestInProgress.current) return;
    const target = square as Square;
    if (selectedSquare === target) {
      clearSelection();
      return;
    }
    if (selectedSquare && game.current.moves({ square: selectedSquare, verbose: true }).some(move => move.to === target)) {
      onPieceDrop({ sourceSquare: selectedSquare, targetSquare: target });
      return;
    }
    selectSquare(target);
  }

  function toggleSound() {
    const value = !soundEnabled;
    setSoundEnabled(value);
    setChessSoundEnabled(value);
    if (value) playChessSound("move");
  }

  function applyState(next: BoardState) {
    const reconstructed = reconstructGame(next.moves);
    if (reconstructed.fen() !== next.fen) throw new Error("Server position mismatch.");
    if (current.current?.id === next.id && !current.current.engineUsed && next.engineUsed) {
      setTakeoverRating(next.engineRating);
    }
    const previous = current.current;
    const nextHistory = reconstructed.history({ verbose: true });
    const lastMove = nextHistory[nextHistory.length - 1];

    // Play only new confirmed moves or a newly finished game, never restored history.
    if (previous?.id === next.id && previous.result === "IN_PROGRESS") {
      const advanced = next.moves.length === previous.moves.length + 1;
      if (next.result === "WIN") playChessSound("win");
      else if (next.result === "LOSS") playChessSound("loss");
      else if (next.result === "DRAW") playChessSound("draw");
      else if (advanced && lastMove) {
        if (lastMove.san.includes("+")) playChessSound("check");
        else if (lastMove.promotion) playChessSound("promotion");
        else if (lastMove.san.startsWith("O-O")) playChessSound("castle");
        else playChessSound(lastMove.captured ? "capture" : "move");
      }
    }

    game.current = reconstructed;
    current.current = next;
    setState(next);
    setPosition(next.fen);
    setHistory(nextHistory);
    const kingInCheck = reconstructed.isCheck()
      ? reconstructed.board().flat().find(
          piece => piece?.type === "k" && piece.color === reconstructed.turn()
        )
      : null;
    setCheckedKing(kingInCheck?.square ?? null);
    clearSelection();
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

const thinkingTime = getThinkingTime();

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
    clearSelection();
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
    clearSelection();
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
    if (isThinking) return state?.turn === "b" ? "The World is thinking..." : "Updating game...";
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

  const boardHighlights: Record<string, CSSProperties> = {};
  const lastMove = history[history.length - 1];

  if (lastMove) {
    boardHighlights[lastMove.from] = { backgroundColor: "#82a5c5" };
    boardHighlights[lastMove.to] = { backgroundColor: "#6199cf" };
  }

  if (checkedKing) {
    boardHighlights[checkedKing] = { backgroundColor: "#d35f66" };
  }

  if (canPlay) {
    for (const [square, style] of Object.entries(legalSquareStyles)) {
      boardHighlights[square] = { ...boardHighlights[square], ...style };
    }
  }

  return (
    <div className="mx-auto w-full max-w-[960px] font-mono"
      onPointerDownCapture={() => { if (soundEnabled) setChessSoundEnabled(true); }}
      onKeyDownCapture={() => { if (soundEnabled) setChessSoundEnabled(true); }}>
      <div className="grid grid-cols-1 items-start
                      gap-5 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">

        {/* Main gameplay area */}

        <div className="w-full min-w-0 space-y-3">

          {/* World player information */}

          <div className="border border-[#294563] bg-[#101d30] p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-[#8299b5]">
                  Opponent / Black
                </p>
                <p className="mt-1 text-lg font-bold text-[#d5e5f5]">
                  The World
                </p>
              </div>
              {isThinking && state?.turn === "b" && !isGameFinished && (
                <div aria-hidden="true" className="flex h-6 items-center gap-1">
                  {Array.from({ length: 8 }, (_, index) => (
                    <span
                      key={index}
                      className="h-4 w-1.5 bg-[#6dbaff] motion-safe:animate-pulse"
                      style={{ animationDelay: `${index * 100}ms` }}
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 border-t border-[#294563] pt-2">
              <CapturedPieces history={history} color="b" />
            </div>
          </div>

          {/* Game status */}
          <div className="flex min-h-12 items-center gap-2 border border-[#294563] bg-[#08111f] px-3 py-2 text-sm text-[#83bfff]">
            <span aria-hidden="true" className="text-[#4eaaff]">&gt;</span>
            <p aria-live="polite" className="min-w-0 break-words font-medium">
              {getGameStatus()}
            </p>
          </div>

          {/* Chessboard and overlays */}

          <div className="relative border-2 border-[#36577e]">
            <div className={!state ? "pointer-events-none select-none grayscale opacity-40" : undefined}
              aria-hidden={!state ? true : undefined} inert={!state}>
            <Chessboard
              options={{
                position,
                darkSquareStyle: { backgroundColor: "#56789b" },
                lightSquareStyle: { backgroundColor: "#d5e1ed" },
                allowDragging: canPlay,
                squareStyles: boardHighlights,
                canDragPiece: ({ piece }) => canPlay && piece.pieceType.startsWith("w"),
                onSquareClick,
                onPieceDrag: ({ square }) => {
                  if (square) selectSquare(square as Square);
                },
                onPieceDrop,
              }}
            />
            </div>

            {/* Inactive board: a game must be created before any move. */}
            {!state && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#08111f]/60 p-3 sm:p-5">
                <div className="w-full max-w-xs border border-[#36577e] bg-[#101d30] p-4 text-center shadow-xl sm:p-6">
                  {isLoading || isThinking ? (
                    <p role="status" className="text-sm text-[#a0b6d0]">
                      {isLoading ? "Restoring saved game..." : "Starting game..."}
                    </p>
                  ) : loadFailed ? (
                    <>
                      <h2 className="text-lg font-bold text-[#d5e5f5]">Unable to load game</h2>
                      <button type="button" onClick={() => void retry()}
                        className="mt-4 w-full border border-[#4f8dd2] bg-[#174375] px-4 py-3 font-medium text-white hover:bg-[#255a93]">
                        [ RETRY ]
                      </button>
                    </>
                  ) : (
                    <>
                      <h2 className="text-lg font-bold text-[#d5e5f5] sm:text-xl">Press New Game to play</h2>
                      <button type="button" onClick={() => void restartGame()}
                        className="mt-4 w-full border border-[#4f8dd2] bg-[#174375] px-4 py-3 font-medium text-white hover:bg-[#255a93] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#83bfff]">
                        [ NEW GAME ]
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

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
                  className="w-[94%] max-h-[96%] overflow-y-auto rounded-sm border
                             border-[#36577e] bg-[#101d30]
                             p-3 sm:p-5 text-center text-white shadow-xl"
                >
                  <p className="mb-3 text-xs uppercase tracking-widest text-[#83bfff]">
                    [ WORLD ANNOUNCEMENT ]
                  </p>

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
                    className="mt-6 w-full rounded-sm
                               bg-[#174375] px-4 py-3
                               font-medium hover:bg-[#255a93]"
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
                  className="w-[94%] max-h-[96%] overflow-y-auto rounded-sm bg-[#101d30]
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
                                   rounded-sm bg-[#174375]
                                   p-2 hover:bg-[#255a93]"
                      >
                        <span className="text-2xl sm:text-4xl">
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
                  className="w-[94%] max-h-[96%] overflow-y-auto rounded-sm border
                             border-[#36577e] bg-[#101d30]
                             p-3 sm:p-5 text-center text-white shadow-xl"
                >
                  <p className="mb-3 text-xs uppercase tracking-widest text-red-300">
                    [ CONFIRM SURRENDER ]
                  </p>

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
                      className="w-full rounded-sm
                                 bg-red-700 px-4 py-3
                                 font-medium hover:bg-red-600"
                    >
                      Confirm surrender
                    </button>

                    <button
                      onClick={() =>
                        setShowSurrenderConfirmation(false)
                      }
                      className="w-full rounded-sm
                                 bg-[#174375] px-4 py-3
                                 font-medium hover:bg-[#255a93]"
                    >
                      Keep fighting
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Human player information */}

          <div className="border border-[#294563] bg-[#101d30] p-3 sm:p-4">
            <p className="text-xs uppercase tracking-wider text-[#8299b5]">
              Player / White
            </p>
            <p className="mt-1 font-bold text-[#d5e5f5]">You</p>
            <div className="mt-3 border-t border-[#294563] pt-2">
              <CapturedPieces history={history} color="w" />
            </div>
          </div>

          {/* Surrender result */}

          {isSurrendered && (
            <div
              className="rounded-sm border border-[#36577e]
                         bg-[#101d30] p-4 text-center text-white"
            >
              <div className="mb-2 text-xs uppercase tracking-widest text-[#83bfff]">[ GAME OVER ]</div>

              <p className="font-semibold">
                The World claims another victory.
              </p>

              <p className="mt-1 text-sm text-[#8299b5]">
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

        <div className="w-full min-w-0 space-y-3">
          <MoveHistory history={history} />

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            className="w-full rounded-sm border border-[#36577e] bg-[#101d30]
                       px-4 py-3 text-sm text-[#83bfff] hover:bg-[#174375]
                       focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#83bfff]"
          >
            [ SOUND: {soundEnabled ? "ON" : "OFF"} ]
          </button>

          <button
            onClick={() => void restartGame()}
            disabled={isLoading || loadFailed || isThinking || isPopupOpen}
            className="w-full rounded-sm bg-[#174375]
                       border border-[#4f8dd2] px-4 py-3 font-medium text-white
                       hover:bg-[#255a93]
                       disabled:opacity-50"
          >
            [ NEW GAME ]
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
            className="w-full rounded-sm border
                       border-red-700 px-4 py-3
                       font-medium text-red-500
                       hover:bg-red-950 hover:text-red-400
                       disabled:cursor-not-allowed
                       disabled:opacity-40"
          >
             [ SURRENDER ]
          </button>
        </div>
      </div>
    </div>
  );
}




