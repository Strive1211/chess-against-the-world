import { z } from "zod";

export const playerMoveSchema = z.object({
  move: z.string().regex(
    /^[a-h][1-8][a-h][1-8][qrbn]?$/,
    "Invalid move format."
  ),
  expectedMoveCount: z.number().int().nonnegative(),
}).strict();

export const worldMoveSchema = z.object({
  expectedMoveCount: z.number().int().nonnegative(),
}).strict();

export type PlayerMoveInput = z.infer<
  typeof playerMoveSchema
>;

export type WorldMoveInput = z.infer<
  typeof worldMoveSchema
>;
export const terminateGameSchema = z.object({
  action: z.enum(["SURRENDER", "ABANDON"]),
  expectedMoveCount: z.number().int().nonnegative(),
}).strict();

export type TerminateGameInput =
  z.infer<typeof terminateGameSchema>;