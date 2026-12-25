export type GameResult =
  | "IN_PROGRESS"
  | "WIN"
  | "LOSS"
  | "DRAW"
  | "ABANDONED";

export type GameTermination =
  | "CHECKMATE"
  | "STALEMATE"
  | "THREEFOLD_REPETITION"
  | "INSUFFICIENT_MATERIAL"
  | "FIFTY_MOVE_RULE"
  | "SURRENDER"
  | "ABANDONMENT";

export type GameState = {
  id: string;
  moves: string[];
  result: GameResult;
  termination: GameTermination | null;
  engineUsed: boolean;
  engineRating: number | null;
  historicalRatingSum: number;
  historicalMoveCount: number;
  startedAt: string;
  completedAt: string | null;
  fen: string;
  turn: "w" | "b";
  moveCount: number;
};

export type WorldMoveResponse = {
  id: string;
  moves: string[];
  move: string;
  notation: string;
  moveSource: "HISTORICAL" | "ENGINE";
  averageRating?: number;
  gamesPlayed?: number;
  historicalRatingSum: number;
  historicalMoveCount: number;
  calculatedEngineRating: number;
  engineUsed: boolean;
  engineRating: number | null;
  engineTakeover: boolean;
  engineRequired: boolean;
  fen: string;
  turn: "w" | "b";
  result: GameResult;
  termination: GameTermination | null;
};

export type PlayerMoveResponse = {
  id: string;
  moves: string[];
  fen: string;
  turn: "w" | "b";
  result: GameResult;
  termination: GameTermination | null;
};

export type TerminationResponse =
  PlayerMoveResponse & {
    completedAt: string;
    engineUsed: boolean;
    engineRating: number | null;
    moveCount: number;
  };

export class GameApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryAfter?: number
  ) {
    super(message);
    this.name = "GameApiError";
  }
}

async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    credentials: "same-origin",
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new GameApiError(
      "Invalid response from the server.",
      response.status
    );
  }

  if (!response.ok) {
    const retryHeader =
      response.headers.get("Retry-After");

    const retryAfter =
      typeof data?.retryAfter === "number"
        ? data.retryAfter
        : retryHeader !== null &&
            Number.isFinite(Number(retryHeader))
          ? Number(retryHeader)
          : undefined;

    throw new GameApiError(
      typeof data?.error === "string"
        ? data.error
        : "Something went wrong.",
      response.status,
      retryAfter
    );
  }

  return data as T;
}

function postRequest<T>(
  url: string,
  body?: object
): Promise<T> {
  return apiRequest<T>(url, {
    method: "POST",
    ...(body !== undefined
      ? {
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      : {}),
  });
}

export async function createGame(): Promise<GameState> {
  const created = await postRequest<{ id: string }>(
    "/api/games"
  );

  return getGame(created.id);
}

export function getGame(
  gameId: string
): Promise<GameState> {
  return apiRequest<GameState>(
    `/api/games/${encodeURIComponent(gameId)}`
  );
}

export function submitPlayerMove(
  gameId: string,
  move: string,
  expectedMoveCount: number
): Promise<PlayerMoveResponse> {
  return postRequest<PlayerMoveResponse>(
    `/api/games/${encodeURIComponent(gameId)}/move`,
    {
      move,
      expectedMoveCount,
    }
  );
}

export function requestWorldMove(
  gameId: string,
  expectedMoveCount: number
): Promise<WorldMoveResponse> {
  return postRequest<WorldMoveResponse>(
    `/api/games/${encodeURIComponent(gameId)}/world-move`,
    {
      expectedMoveCount,
    }
  );
}

export function terminateGame(
  gameId: string,
  action: "SURRENDER" | "ABANDON",
  expectedMoveCount: number
): Promise<TerminationResponse> {
  return postRequest<TerminationResponse>(
    `/api/games/${encodeURIComponent(gameId)}/terminate`,
    {
      action,
      expectedMoveCount,
    }
  );
}
export async function getActiveGame(): Promise<GameState | null> {
  const response = await apiRequest<{
    game: GameState | null;
  }>("/api/games/active");

  return response.game;
}