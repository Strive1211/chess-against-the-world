import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "@/lib/redis";

// World Move API
export const worldMoveLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(300, "1 m"),
  analytics: false,
  prefix: "ratelimit:world-move",
});

// Individual Lichess requests
export const lichessLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(20, "1 m"),
  analytics: false,
  prefix: "ratelimit:lichess",
});

// Global Lichess requests
export const globalLichessLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(30, "1 m"),
  analytics: false,
  prefix: "ratelimit:lichess-global",
});

// Registration per IP
export const registrationLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "1 h"),
  analytics: false,
  prefix: "ratelimit:registration",
  timeout: 0,
});
// Login per IP
export const loginIPLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(20, "15 m"),
  analytics: false,
  prefix: "ratelimit:login-ip",
  timeout: 0,
});

// Login per username
export const loginUsernameLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "15 m"),
  analytics: false,
  prefix: "ratelimit:login-username",
  timeout: 0,
});

// Global registration limit
export const globalRegistrationLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(120, "1 m"),
  analytics: false,
  prefix: "ratelimit:registration-global",
  timeout: 0,
});

// Global login limit
export const globalLoginLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(300, "1 m"),
  analytics: false,
  prefix: "ratelimit:login-global",
  timeout: 0,
});
// Stockfish requests per user
export const engineUserLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(30, "1 m"),
  analytics: false,
  prefix: "ratelimit:engine-user",
  timeout: 0,
});

// Stockfish requests per IP
export const engineIPLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(150, "1 m"),
  analytics: false,
  prefix: "ratelimit:engine-ip",
  timeout: 0,
});

// Global Stockfish requests
export const globalEngineLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(60, "1 m"),
  analytics: false,
  prefix: "ratelimit:engine-global",
  timeout: 0,
});
