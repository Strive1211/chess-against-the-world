
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "@/lib/redis";

// Limit all World Move API requests per IP.
export const worldMoveLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(60, "1 m"),
  analytics: false,
  prefix: "ratelimit:world-move",
});

// Limit uncached requests per IP.
export const lichessLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(20, "1 m"),
  analytics: false,
  prefix: "ratelimit:lichess",
});

// Protect Lichess across all users.
export const globalLichessLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(30, "1 m"),
  analytics: false,
  prefix: "ratelimit:lichess-global",
});
