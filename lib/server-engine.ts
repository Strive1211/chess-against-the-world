import { spawn } from "node:child_process";
import path from "node:path";

export function getServerEngineMove(
  moves: string[],
  rating: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const enginePath = path.join(
      process.cwd(),
      "node_modules",
      "stockfish",
      "bin",
      "stockfish-19-lite-single.js"
    );

    const targetRating = Math.max(
      1320,
      Math.min(3190, Math.round(rating))
    );

    const engine = spawn(
      process.execPath,
      [enginePath],
      {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      }
    );

    let settled = false;
    let buffer = "";

    function finish(error?: Error, move?: string) {
      if (settled) return;

      settled = true;

      clearTimeout(timeout);
      engine.kill();

      if (error) {
        reject(error);
      } else if (move) {
        resolve(move);
      } else {
        reject(new Error("No engine move found."));
      }
    }

    const timeout = setTimeout(() => {
      finish(new Error("Stockfish request timed out."));
    }, 15000);

    function send(command: string) {
      if (!settled) {
        engine.stdin.write(command + "\n");
      }
    }

    function handleLine(line: string) {
      if (settled) return;

      const message = line.trim();

      if (message === "uciok") {
        send("setoption name UCI_LimitStrength value true");
        send(`setoption name UCI_Elo value ${targetRating}`);
        send("isready");
      }

      if (message === "readyok") {
        const position = moves.length
          ? `position startpos moves ${moves.join(" ")}`
          : "position startpos";

        send(position);
        send("go movetime 500");
      }

      if (message.startsWith("bestmove")) {
        const move = message.split(/\s+/)[1];

        if (
          !move ||
          !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)
        ) {
          finish(new Error("Invalid engine move."));
          return;
        }

        finish(undefined, move);
      }
    }

    engine.stdout.on("data", (chunk) => {
      buffer += chunk.toString();

      const lines = buffer.split(/\r?\n/);

      buffer = lines.pop() ?? "";

      for (const line of lines) {
        handleLine(line);
      }
    });

    engine.stderr.on("data", (chunk) => {
      console.error("[STOCKFISH]", chunk.toString());
    });

    engine.stdin.on("error", (error) => {
      finish(error);
    });

    engine.on("error", (error) => {
      finish(error);
    });

    engine.on("exit", () => {
      if (!settled) {
        finish(new Error("Stockfish exited unexpectedly."));
      }
    });

    send("uci");
  });
}