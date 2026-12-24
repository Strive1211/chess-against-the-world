
export function getEngineMove(
  fen: string,
  rating: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const engine = new Worker(
      "/stockfish/stockfish-19-lite-single.js"
    );

    const targetRating = Math.max(
      1320,
      Math.min(3190, Math.round(rating))
    );

    const timeout = setTimeout(() => {
      engine.terminate();
      reject(new Error("Engine request timed out."));
    }, 15000);

    engine.onmessage = (event) => {
      const message = String(event.data).trim();

      if (message === "uciok") {
        engine.postMessage(
          "setoption name UCI_LimitStrength value true"
        );

        engine.postMessage(
          `setoption name UCI_Elo value ${targetRating}`
        );

        engine.postMessage("isready");
      }

      if (message === "readyok") {
        engine.postMessage(`position fen ${fen}`);
        engine.postMessage("go movetime 500");
      }

      if (message.startsWith("bestmove")) {
        const move = message.split(/\s+/)[1];

        clearTimeout(timeout);
        engine.terminate();

        if (!move || move === "(none)" || move === "0000") {
          reject(new Error("No legal engine move found."));
          return;
        }

        resolve(move);
      }
    };

    engine.onerror = () => {
      clearTimeout(timeout);
      engine.terminate();
      reject(new Error("Chess engine failed."));
    };

    engine.postMessage("uci");
  });
}
